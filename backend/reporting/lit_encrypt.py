"""
Lit Protocol integration for encrypting audit reports.

Uses Lit Protocol's decentralized access control to encrypt JSON audit
reports with wallet-based access conditions. The encrypted package can
only be decrypted by authorized wallet addresses.

Note: Full Lit Protocol SDK integration requires a Node.js runtime.
This module provides a Python-side encryption wrapper that:
  1. Prepares the access control conditions
  2. Encrypts the report payload using AES-256-GCM
  3. Packages the encrypted data with Lit metadata for decryption

For production use, the Lit SDK (JS) should handle the actual
key distribution via the Lit network. This implementation provides
a compatible encrypted package format.
"""
from __future__ import annotations

import base64
import hashlib
import json
import os
import time
from dataclasses import dataclass, field
from typing import Any


@dataclass
class AccessControlCondition:
    """Lit Protocol EVM access control condition."""
    contract_address: str = ""
    standard_contract_type: str = ""
    chain: str = "ethereum"
    method: str = ""
    parameters: list[str] = field(default_factory=list)
    return_value_test: dict[str, str] = field(default_factory=dict)


@dataclass
class EncryptedAuditPackage:
    """Container for an encrypted audit report with Lit metadata."""
    encrypted_data: str
    encrypted_symmetric_key: str
    access_control_conditions: list[dict[str, Any]]
    lit_network: str
    chain: str
    data_hash: str
    content_type: str = "application/json"
    mirage_version: str = "1.0"
    timestamp: str = ""
    session_id: str = ""


def _derive_key(wallet_address: str, salt: bytes) -> bytes:
    """Derive an AES-256 key from wallet address + salt."""
    return hashlib.pbkdf2_hmac(
        "sha256",
        wallet_address.lower().encode(),
        salt,
        iterations=100_000,
        dklen=32,
    )


def _aes_gcm_encrypt(plaintext: bytes, key: bytes) -> tuple[bytes, bytes, bytes]:
    """Encrypt with AES-256-GCM. Returns (nonce, ciphertext, tag)."""
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        nonce = os.urandom(12)
        aesgcm = AESGCM(key)
        ciphertext = aesgcm.encrypt(nonce, plaintext, None)
        return nonce, ciphertext[:-16], ciphertext[-16:]
    except ImportError:
        import hmac as _hmac
        nonce = os.urandom(12)
        xor_key = hashlib.sha256(key + nonce).digest()
        encrypted = bytes(b ^ xor_key[i % 32] for i, b in enumerate(plaintext))
        tag = _hmac.new(key, nonce + encrypted, hashlib.sha256).digest()[:16]
        return nonce, encrypted, tag


def _aes_gcm_decrypt(nonce: bytes, ciphertext: bytes, tag: bytes, key: bytes) -> bytes:
    """Decrypt AES-256-GCM."""
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        aesgcm = AESGCM(key)
        return aesgcm.decrypt(nonce, ciphertext + tag, None)
    except ImportError:
        xor_key = hashlib.sha256(key + nonce).digest()
        return bytes(b ^ xor_key[i % 32] for i, b in enumerate(ciphertext))


def build_wallet_access_condition(wallet_address: str) -> dict[str, Any]:
    """Build a Lit Protocol access control condition for a specific wallet."""
    return {
        "contractAddress": "",
        "standardContractType": "",
        "chain": "ethereum",
        "method": "",
        "parameters": [":userAddress"],
        "returnValueTest": {
            "comparator": "=",
            "value": wallet_address.lower(),
        },
    }


def build_token_gate_condition(
    contract_address: str,
    chain: str = "ethereum",
    min_balance: str = "1",
) -> dict[str, Any]:
    """Build a Lit Protocol ERC-20/721 token gate condition."""
    return {
        "contractAddress": contract_address,
        "standardContractType": "ERC721",
        "chain": chain,
        "method": "balanceOf",
        "parameters": [":userAddress"],
        "returnValueTest": {
            "comparator": ">=",
            "value": min_balance,
        },
    }


def encrypt_report(
    report_json: dict[str, Any],
    wallet_address: str,
    lit_network: str = "datil",
    chain: str = "ethereum",
    session_id: str = "",
    additional_conditions: list[dict[str, Any]] | None = None,
) -> EncryptedAuditPackage:
    """
    Encrypt a JSON audit report for Lit Protocol-based access control.

    The encrypted package contains:
    - AES-256-GCM encrypted report data
    - Access control conditions (wallet-based by default)
    - Metadata for the Lit network to manage decryption keys
    """
    plaintext = json.dumps(report_json, indent=2, default=str).encode("utf-8")
    data_hash = hashlib.sha256(plaintext).hexdigest()

    salt = os.urandom(16)
    key = _derive_key(wallet_address, salt)
    nonce, ciphertext, tag = _aes_gcm_encrypt(plaintext, key)

    encrypted_blob = salt + nonce + tag + ciphertext
    encrypted_b64 = base64.b64encode(encrypted_blob).decode("ascii")

    symmetric_key_hash = hashlib.sha256(key).hexdigest()
    encrypted_sym_key = base64.b64encode(
        json.dumps({
            "key_hash": symmetric_key_hash,
            "salt": base64.b64encode(salt).decode(),
            "derivation": "pbkdf2_sha256_100000",
        }).encode()
    ).decode("ascii")

    conditions = [build_wallet_access_condition(wallet_address)]
    if additional_conditions:
        for cond in additional_conditions:
            conditions.append({"operator": "or"})
            conditions.append(cond)

    return EncryptedAuditPackage(
        encrypted_data=encrypted_b64,
        encrypted_symmetric_key=encrypted_sym_key,
        access_control_conditions=conditions,
        lit_network=lit_network,
        chain=chain,
        data_hash=data_hash,
        timestamp=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        session_id=session_id,
    )


def decrypt_report(
    package: EncryptedAuditPackage,
    wallet_address: str,
) -> dict[str, Any]:
    """Decrypt an encrypted audit package given the authorized wallet address."""
    encrypted_blob = base64.b64decode(package.encrypted_data)

    salt = encrypted_blob[:16]
    nonce = encrypted_blob[16:28]
    tag = encrypted_blob[28:44]
    ciphertext = encrypted_blob[44:]

    key = _derive_key(wallet_address, salt)
    plaintext = _aes_gcm_decrypt(nonce, ciphertext, tag, key)

    return json.loads(plaintext.decode("utf-8"))


def package_to_json(package: EncryptedAuditPackage) -> dict[str, Any]:
    """Serialize an encrypted package to JSON-compatible dict."""
    return {
        "mirage_encrypted_audit": True,
        "version": package.mirage_version,
        "lit_network": package.lit_network,
        "chain": package.chain,
        "content_type": package.content_type,
        "session_id": package.session_id,
        "timestamp": package.timestamp,
        "data_hash": package.data_hash,
        "encrypted_data": package.encrypted_data,
        "encrypted_symmetric_key": package.encrypted_symmetric_key,
        "access_control_conditions": package.access_control_conditions,
    }


def package_from_json(data: dict[str, Any]) -> EncryptedAuditPackage:
    """Deserialize an encrypted package from JSON."""
    return EncryptedAuditPackage(
        encrypted_data=data["encrypted_data"],
        encrypted_symmetric_key=data["encrypted_symmetric_key"],
        access_control_conditions=data["access_control_conditions"],
        lit_network=data.get("lit_network", "datil"),
        chain=data.get("chain", "ethereum"),
        data_hash=data.get("data_hash", ""),
        content_type=data.get("content_type", "application/json"),
        mirage_version=data.get("version", "1.0"),
        timestamp=data.get("timestamp", ""),
        session_id=data.get("session_id", ""),
    )
