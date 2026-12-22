"""
dependencies.py
===============
Dependencias de FastAPI: funciones que se ejecutan ANTES de un endpoint.
Equivale a tu auth middleware de Node.
"""

import secrets

from fastapi import Header, HTTPException

from app import config


def verificar_api_key(x_api_key: str | None = Header(default=None, alias="x-api-key")) -> None:
    """Rechaza con 401 si falta el header x-api-key o no coincide.

    secrets.compare_digest compara en tiempo constante: tarda lo mismo aunque
    la clave coincida en los primeros caracteres, así no se puede adivinar
    letra por letra midiendo tiempos.
    """
    if (
        x_api_key is None
        or config.API_KEY is None
        or not secrets.compare_digest(x_api_key, config.API_KEY)
    ):
        raise HTTPException(status_code=401, detail="API key inválida o ausente")