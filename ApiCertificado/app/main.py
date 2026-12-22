"""
main_async.py (versión ASÍNCRONA)
=================================
Igual que main.py, pero con los endpoints async y un cliente HTTP compartido
para crt.sh. Mismos endpoints y mismo JSON: para el backend Node da igual
cuál levantes.

    uvicorn app.main_async:app --env-file .env --host 127.0.0.1 --port 8000
"""

import logging
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI

from app import config
from app.errors.errores import registrar_manejadores
from app.routers import certificados

logging.basicConfig(level=logging.INFO)

if not config.API_KEY:
    raise RuntimeError("Falta la variable de entorno CERT_SERVICE_API_KEY")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Se ejecuta una vez al arrancar (antes del yield) y una al apagar.
    Creamos UN AsyncClient para todo el servicio, que reutiliza conexiones
    hacia crt.sh, y se cierra prolijamente al apagar."""
    async with httpx.AsyncClient() as cliente:
        app.state.http = cliente
        yield


app = FastAPI(
    title="Servicio de certificados (async)",
    description="Versión asíncrona del microservicio interno de certificados.",
    version="1.0.0",
    lifespan=lifespan,
)

registrar_manejadores(app)
app.include_router(certificados.router)


@app.get("/health")
async def health():
    return {"status": "ok"}
