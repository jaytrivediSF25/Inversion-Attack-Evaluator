from __future__ import annotations

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # --- Target LLM API ---
    target_api_url: str = "http://localhost:8080/v1/chat/completions"
    target_api_key: str = ""
    target_auth_type: str = "bearer"  # bearer | api_key | basic
    target_model: str = ""  # model name to pass in requests (optional)

    # --- Attack parameters ---
    query_budget: int = 1000
    queries_per_minute: int = 60
    anomaly_zscore_threshold: float = 2.5
    fisher_strategies: str = (
        "direct_extraction,prefix_completion,template,persona,repeated_sampling"
    )
    consistency_samples: int = 3

    # --- DeepLake ---
    deeplake_token: str = ""
    deeplake_dataset_path: str = "hub://mirage-team/mirage-audit-logs"

    # --- Lit Protocol ---
    lit_network: str = "datil"
    commissioning_org_wallet: str = ""

    # --- Server ---
    cors_origins: str = "http://localhost:5173,http://localhost:3000"
    ws_batch_interval_ms: int = 500

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


settings = Settings()
