"""
ssrf.py
=======
Protección contra SSRF (Server-Side Request Forgery). Lógica PURA: no hace
red, solo valida. La usan igual la versión síncrona (tls.py) y la asíncrona
(tls_async.py), así la regla de seguridad existe una sola vez.
 
SSRF: un atacante le pide a NUESTRO servidor que se conecte a un lugar que él
elige, por ejemplo https://localhost, https://192.168.0.1 o
https://169.254.169.254 (metadatos de la nube, que pueden filtrar
credenciales). La defensa tiene tres partes:
 
  a) Aceptar solo URLs https:// y quedarse con el hostname (extraer_dominio).
  b) Resolver el DNS y rechazar si ALGUNA IP no es pública (validar_ips).
  c) Conectarse a la IP ya validada, no al nombre (eso lo hacen tls.py y
     tls_async.py), para evitar DNS rebinding.
"""
 
import ipaddress
from urllib.parse import urlparse
 
from app.config import MAX_LARGO_DOMINIO
from app.errors.errores import DestinoNoPermitidoError
 
 
def extraer_dominio(url: str) -> str:
    """Devuelve el hostname de una URL https://, en minúsculas y en punycode.
 
    Ejemplo: "https://www.galicia.ar/personas?x=1" -> "www.galicia.ar"
    """
    partes = urlparse(url.strip())
 
    # Solo tiene sentido analizar sitios con TLS. Esto también bloquea
    # esquemas peligrosos como file://, ftp://, gopher://, etc.
    if partes.scheme != "https":
        raise DestinoNoPermitidoError("Solo se permiten URLs https://")
 
    # urlparse ya devuelve el hostname en minúsculas y sin el puerto.
    hostname = partes.hostname
    if not hostname:
        raise DestinoNoPermitidoError("No se pudo extraer el dominio de la URL")
 
    # "ejemplo.com." es lo mismo que "ejemplo.com".
    hostname = hostname.rstrip(".")
 
    # Dominios internacionales (tildes, ñ...) a punycode (xn--...): es la forma
    # real en DNS y evita duplicados en la base.
    try:
        hostname = hostname.encode("idna").decode("ascii")
    except UnicodeError:
        raise DestinoNoPermitidoError("El dominio contiene caracteres inválidos")
 
    if not hostname or len(hostname) > MAX_LARGO_DOMINIO:
        raise DestinoNoPermitidoError("El dominio tiene un largo inválido")
 
    return hostname
 
 
def es_ip_publica(ip_texto: str) -> bool:
    """True solo si la IP es enrutable en Internet.
 
    `is_global` es False para todo lo que queremos bloquear:
      - 127.0.0.0/8 y ::1                      -> loopback (la propia máquina)
      - 10/8, 172.16/12, 192.168/16, fc00::/7  -> redes privadas
      - 169.254.0.0/16, fe80::/10              -> link-local (metadatos de la nube)
      - 100.64.0.0/10                          -> CGNAT de proveedores(una tecnología que utilizan los proveedores de servicios de internet (ISP) 
      para hacer que cientos o miles de clientes compartan una sola dirección IP pública)
      - 0.0.0.0, multicast, reservadas, documentación, etc.
    """
    # Las IPv6 link-local pueden venir con "%interfaz" (ej. fe80::1%eth0).
    ip = ipaddress.ip_address(ip_texto.split("%")[0])
 
    # Una IPv6 puede "envolver" una IPv4 (::ffff:127.0.0.1). Si es así,
    # evaluamos la IPv4 de adentro, que es a donde iría la conexión.
    if ip.version == 6 and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
 
    return ip.is_global
 
 
def validar_ips(dominio: str, resultados_getaddrinfo: list) -> list[str]:
    """Recibe lo que devolvió getaddrinfo y devuelve las IPs sin duplicados,
    solo si TODAS son públicas.
 
    Exigimos todas (no alcanza con una) porque un atacante puede configurar un
    dominio que devuelva a la vez una IP pública y una privada.
    """
    # Cada resultado es una tupla; la IP está en resultado[4][0].
    # dict.fromkeys quita duplicados manteniendo el orden.
    ips = list(dict.fromkeys(r[4][0] for r in resultados_getaddrinfo))
    if not ips:
        raise DestinoNoPermitidoError(f"El dominio {dominio} no tiene direcciones IP")
 
    for ip in ips:
        if not es_ip_publica(ip):
            raise DestinoNoPermitidoError(
                f"El dominio {dominio} apunta a una dirección no pública ({ip})"
            )
    return ips
 