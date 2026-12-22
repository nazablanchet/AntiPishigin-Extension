
import os
from dotenv import load_dotenv
load_dotenv()
# --- Seguridad --------------------------------------------------------------

# API key que el backend Node manda en el header x-api-key.
# Se lee de la variable de entorno, nunca se escribe en el código.
# main.py verifica al arrancar que exista (acá no, para que los services se
# puedan usar desde consola sin tener la clave).
API_KEY: str | None = os.environ.get("CERT_SERVICE_API_KEY")

# Una URL de más de 2048 caracteres no tiene sentido para esto.
MAX_LARGO_URL = 2048

# --- Conexión TLS a los sitios ----------------------------------------------

# Solo HTTPS al puerto estándar. Se ignora cualquier puerto de la URL para que
# nadie use el servicio como escáner de puertos.
PUERTO_HTTPS = 443

# Segundos máximos para conectar y para el handshake TLS.
TIMEOUT_CONEXION = 5

# Largo máximo de un nombre de dominio según el estándar DNS.
MAX_LARGO_DOMINIO = 253

# --- Certificate Transparency (crt.sh) --------------------------------------

CRT_SH_URL = "https://crt.sh/"
TIMEOUT_CRT_SH = 15  # crt.sh suele ser lento; 
REINTENTOS_CRT_SH = 1        # crt.sh falla seguido: un reintento más
PAUSA_REINTENTO_CRT_SH = 2   # segundos de espera antes de reintentar
USER_AGENT = "detector-phishing-tesis/1.0"