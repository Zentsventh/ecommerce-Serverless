from pathlib import Path
import json
import textwrap
from PIL import Image, ImageDraw, ImageFont
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

ROOT = Path(__file__).resolve().parent
ORIG = ROOT / "21-resultados-originales"

# Render real CLI/JSON evidence as readable 1920x1080 PNG documents.
def load_font(size):
    candidates = [
        r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\consola.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    ]
    for p in candidates:
        if Path(p).exists():
            return ImageFont.truetype(p, size=size)
    return ImageFont.load_default()

for src in sorted(ORIG.glob("*")):
    if src.suffix.lower() not in {".json", ".txt", ".log"}:
        continue
    text = src.read_text(encoding="utf-8", errors="replace")
    target = ROOT / "21-resultados-originales" / (src.stem + "-evidencia.png")
    im = Image.new("RGB", (1920, 1080), "white")
    d = ImageDraw.Draw(im)
    title_font = load_font(38)
    font = load_font(20)
    d.text((80, 40), f"EVIDENCIA REAL - AZURE CLI | {src.name}", fill="#0078D4", font=title_font)
    d.line((80, 100, 1840, 100), fill="#0078D4", width=3)
    y = 125
    for line in text.splitlines():
        chunks = textwrap.wrap(line, width=150, replace_whitespace=False, drop_whitespace=False) or [""]
        for chunk in chunks:
            d.text((80, y), chunk, fill="#202124", font=font)
            y += 29
            if y > 1035:
                break
        if y > 1035:
            break
    im.save(target, optimize=True)

# Real architecture diagrams with dashed boxes/arrows for pending verification.
DIAGRAMS = ROOT / "19-diagramas"
DIAGRAMS.mkdir(parents=True, exist_ok=True)

def save_mpl(name, nodes, edges, title, pending=None):
    fig, ax = plt.subplots(figsize=(16, 9), dpi=120)
    ax.set_xlim(0, 16); ax.set_ylim(0, 9); ax.axis("off")
    ax.set_title(title, fontsize=22, weight="bold", pad=20)
    pending = set(pending or [])
    boxes = {}
    for key, (label, x, y, w, h) in nodes.items():
        is_pending = key in pending
        box = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.04,rounding_size=0.12",
                             linewidth=2.0 if not is_pending else 1.5,
                             linestyle="--" if is_pending else "-",
                             edgecolor="#A0522D" if is_pending else "#0078D4",
                             facecolor="#FFF4E5" if is_pending else "#EAF4FB")
        ax.add_patch(box)
        ax.text(x+w/2, y+h/2, label, ha="center", va="center", fontsize=11,
                wrap=True, fontfamily="DejaVu Sans")
        boxes[key] = (x+w/2, y+h/2)
    for a, b, label in edges:
        xa, ya = boxes[a]; xb, yb = boxes[b]
        is_pending = a in pending or b in pending
        arrow = FancyArrowPatch((xa, ya), (xb, yb), arrowstyle="-|>", mutation_scale=14,
                                linewidth=1.8, linestyle="--" if is_pending else "-",
                                color="#A0522D" if is_pending else "#555555")
        ax.add_patch(arrow)
        if label:
            ax.text((xa+xb)/2, (ya+yb)/2+0.18, label, ha="center", va="bottom", fontsize=9,
                    bbox=dict(facecolor="white", edgecolor="none", alpha=0.85))
    ax.text(0.2, 0.15, "Nota: líneas discontinuas representan componentes o flujos aún pendientes de verificación.", fontsize=9, color="#A0522D")
    base = DIAGRAMS / name
    fig.savefig(base.with_suffix(".png"), dpi=300, bbox_inches="tight", facecolor="white")
    fig.savefig(base.with_suffix(".svg"), bbox_inches="tight", facecolor="white")
    fig.savefig(base.with_suffix(".pdf"), bbox_inches="tight", facecolor="white")
    plt.close(fig)

nodes_arch = {
    "user": ("Usuarios / dispositivos", 0.3, 3.7, 2.0, 1.2),
    "apim": ("Azure API\nManagement", 3.0, 6.2, 2.2, 1.2),
    "aca": ("Container Apps\nLaravel / Inertia", 3.0, 3.7, 2.4, 1.3),
    "mysql": ("Azure Database\nfor MySQL", 6.4, 5.6, 2.2, 1.2),
    "blob": ("Blob Storage\nmedia / private", 6.4, 3.5, 2.2, 1.2),
    "acr": ("Container\nRegistry", 6.4, 1.5, 2.2, 1.2),
    "kv": ("Key Vault", 9.8, 6.2, 2.0, 1.2),
    "event": ("Event Grid", 9.8, 4.2, 2.0, 1.2),
    "queue": ("Queue Storage", 12.6, 4.2, 2.0, 1.2),
    "func": ("Azure Functions\n/Python", 12.6, 2.0, 2.0, 1.3),
}
edges_arch = [("user","apim","HTTPS/API"),("apim","aca","proxy"),("user","aca","web"),("aca","mysql","SQL privado"),("aca","blob","imágenes"),("aca","acr","imagen"),("aca","kv","secrets"),("blob","event","BlobCreated"),("event","queue","cola"),("queue","func","poller/trigger")]
save_mpl("diagrama-01-arquitectura-serverless", nodes_arch, edges_arch, "Arquitectura Cloud Serverless - KIMORA", pending=["func","queue","event"])

nodes_img = {"admin":("Administrador",0.5,3.7,2.0,1.2),"laravel":("Laravel almacena\noriginal",3.2,3.7,2.3,1.2),"private":("Blob privado\nimage-originals",6.2,3.7,2.4,1.2),"grid":("Event Grid",9.2,5.6,2.2,1.2),"queue":("Queue Storage",9.2,3.2,2.2,1.2),"func":("Azure Function\nPython/Pillow",12.2,3.2,2.4,1.3),"media":("Blob público\nserverless/WebP",12.2,5.8,2.4,1.2)}
edges_img=[("admin","laravel","subida"),("laravel","private","original"),("private","grid","BlobCreated"),("grid","queue","evento"),("queue","func","mensaje"),("func","media","thumbnail/catalog/detail")]
save_mpl("diagrama-07-procesamiento-imagenes",nodes_img,edges_img,"Procesamiento de imágenes mediante Azure Functions",pending=["func","media"])

nodes_apim={"client":("Cliente/Postman",0.5,3.7,2.0,1.2),"apim":("API Management\nConsumption",3.2,3.7,2.5,1.3),"policy":("Suscripción +\nRate-limit 30/min",6.5,5.6,2.4,1.2),"web":("Container App\nLaravel API",9.8,3.7,2.5,1.3),"db":("MySQL privado",13.2,3.7,2.2,1.2)}
edges_apim=[("client","apim","HTTPS + clave"),("apim","policy","validación"),("policy","web","backend"),("web","db","lectura")]
save_mpl("diagrama-09-api-management",nodes_apim,edges_apim,"Funcionamiento de Azure API Management")

nodes_scale={"traffic":("Tráfico HTTP",0.5,3.7,2.0,1.2),"keda":("Regla HTTP\n10 concurrentes",3.2,3.7,2.4,1.2),"rep0":("0 réplicas",6.5,5.8,2.0,1.2),"rep1":("1 réplica",9.2,5.8,2.0,1.2),"rep3":("hasta 3 réplicas",11.8,5.8,2.2,1.2),"aca":("Container App\nLaravel",9.2,2.8,2.4,1.3),"down":("Reducción\ncooldown",6.5,1.2,2.2,1.2)}
edges_scale=[("traffic","keda","solicitudes"),("keda","rep0","sin demanda"),("keda","rep1","demanda"),("rep1","rep3","carga"),("rep3","down","fin carga"),("down","rep0","cooldown"),("aca","traffic","respuesta")]
save_mpl("diagrama-10-autoescalamiento",nodes_scale,edges_scale,"Autoescalamiento de Azure Container Apps",pending=["rep1","rep3","down"])

# Remaining technical diagrams.
nodes_vps={"client":("Usuario",0.5,3.7,2.0,1.2),"dns":("DNS/VPS",3.2,5.8,2.2,1.2),"vps":("Servidor VPS\nApache/Nginx",6.2,3.7,2.6,1.4),"laravel":("Laravel",9.7,5.8,2.2,1.2),"disk":("Disco local\npublic/private",9.7,3.2,2.4,1.2),"mysql":("MySQL",12.8,3.7,2.2,1.2)}
edges_vps=[("client","dns","HTTPS"),("dns","vps","petición"),("vps","laravel","PHP"),("laravel","disk","archivos"),("laravel","mysql","SQL")]
save_mpl("diagrama-02-arquitectura-vps",nodes_vps,edges_vps,"Arquitectura tradicional VPS y Docker")

nodes_cmp={"vps":("VPS tradicional\ngestión servidor",1.0,4.0,3.2,1.5),"scale":("Escalado vertical/horizontal\nmanual o limitado",5.2,6.2,3.4,1.4),"serverless":("Azure Serverless\nContainer Apps + Functions",11.0,4.0,3.2,1.5),"cost":("Costo por uso\nsegún medición",5.2,2.0,3.4,1.4)}
edges_cmp=[("vps","scale","operación"),("scale","serverless","migración académica"),("serverless","cost","consumo")]
save_mpl("diagrama-03-comparativa-vps-serverless",nodes_cmp,edges_cmp,"Comparativa de arquitectura VPS y Serverless",pending=["serverless","cost"])

nodes_net={"acaenv":("Container Apps Environment",1.0,4.0,3.2,1.4),"appvnet":("VNet app\n10.42.0.0/23",5.5,4.0,2.8,1.4),"dbnet":("VNet MySQL\npor ubicación",9.5,4.0,2.8,1.4),"dns":("DNS privado\nprivate.mysql.database.azure.com",12.8,4.0,2.8,1.4)}
edges_net=[("acaenv","appvnet","subred"),("appvnet","dbnet","VNet peering"),("dbnet","dns","resolución privada")]
save_mpl("diagrama-04-infraestructura-red",nodes_net,edges_net,"Infraestructura de red y conectividad privada")

nodes_comm={"web":("Laravel Web/API",1.0,4.0,2.4,1.3),"blob":("Blob Storage",4.5,6.2,2.2,1.2),"grid":("Event Grid",7.8,6.2,2.2,1.2),"queue":("Queue Storage",10.8,6.2,2.2,1.2),"func":("Functions",13.8,4.0,2.2,1.2),"mysql":("MySQL",4.5,2.0,2.2,1.2),"apim":("APIM",7.8,2.0,2.2,1.2)}
edges_comm=[("web","blob","archivos"),("blob","grid","evento"),("grid","queue","cola"),("queue","func","trigger/poller"),("web","mysql","datos"),("apim","web","proxy")]
save_mpl("diagrama-05-comunicacion-servicios",nodes_comm,edges_comm,"Comunicación entre servicios Azure",pending=["grid","queue","func"])

nodes_cicd={"git":("GitHub",0.5,4.0,2.0,1.2),"verify":("Tests/Lint/Bicep",3.2,4.0,2.5,1.2),"oidc":("OIDC Azure",6.5,5.8,2.2,1.2),"acr":("ACR",6.5,3.2,2.2,1.2),"aca":("Container Apps",9.8,4.0,2.5,1.2),"func":("Functions",12.8,5.8,2.2,1.2),"apim":("APIM",12.8,2.2,2.2,1.2)}
edges_cicd=[("git","verify","push/dispatch"),("verify","oidc","autenticación"),("oidc","acr","push"),("acr","aca","deploy"),("oidc","func","publish"),("oidc","apim","update")]
save_mpl("diagrama-06-cicd",nodes_cicd,edges_cicd,"Integración continua y despliegue automatizado")

nodes_blob={"private":("Contenedor privado",0.5,4.0,2.6,1.3),"event":("Event Grid\nBlobCreated",4.0,4.0,2.4,1.3),"queue":("Queue image-events",7.2,4.0,2.4,1.3),"poller":("Timer poller",10.4,5.8,2.2,1.2),"trigger":("Queue trigger",10.4,2.2,2.2,1.2),"media":("Contenedor media",13.5,4.0,2.4,1.3)}
edges_blob=[("private","event","subida original"),("event","queue","mensaje"),("queue","poller","cada 30 s"),("queue","trigger","trigger nativo"),("poller","media","WebP"),("trigger","media","WebP")]
save_mpl("diagrama-08-blob-eventgrid-queue",nodes_blob,edges_blob,"Integración Blob Storage, Event Grid y Queue Storage",pending=["poller","trigger","media"])

nodes_sec={"identity":("Identidad administrada",0.5,4.0,2.8,1.3),"kv":("Key Vault",4.5,6.0,2.2,1.2),"blob":("Blob Storage",4.5,2.0,2.2,1.2),"acr":("ACR Pull",8.0,6.0,2.2,1.2),"queue":("Queue Contributor",8.0,2.0,2.4,1.2),"db":("MySQL privado",11.8,4.0,2.4,1.3)}
edges_sec=[("identity","kv","secretos"),("identity","blob","Blob Data"),("identity","acr","AcrPull"),("identity","queue","Queue Data"),("identity","db","usuario aplicación")]
save_mpl("diagrama-11-seguridad-identidades",nodes_sec,edges_sec,"Seguridad e identidades administradas")

nodes_mon={"aca":("Container Apps",0.5,5.8,2.4,1.2),"func":("Functions",0.5,3.2,2.4,1.2),"apim":("API Management",0.5,0.8,2.4,1.2),"logs":("Log Analytics",5.0,4.0,2.6,1.4),"ai":("Application Insights",9.0,4.0,2.6,1.4),"dash":("Azure Monitor",12.8,4.0,2.6,1.4)}
edges_mon=[("aca","logs","logs/métricas"),("func","ai","trazas"),("apim","logs","gateway"),("logs","dash","consultas"),("ai","dash","telemetría")]
save_mpl("diagrama-12-monitorizacion",nodes_mon,edges_mon,"Monitoreo y observabilidad",pending=["func","logs","ai"])

# Basic scientific plots only from verified measurements.
GRAPHICS = ROOT / "20-graficos"
GRAPHICS.mkdir(parents=True, exist_ok=True)
plt.rcParams.update({"font.family":"serif","font.size":11,"axes.grid":True,"grid.alpha":0.25})

# Verified APIM rate limit result: 24 accepted and 11 rejected in a 35-request burst.
labels=["HTTP 200","HTTP 429"]
values=[24,11]
fig,ax=plt.subplots(figsize=(8,5),dpi=150)
ax.bar(labels,values,color=["#2E75B6","#C00000"],width=0.55)
ax.set_ylabel("Solicitudes")
ax.set_title("Respuesta del límite de solicitudes APIM")
ax.set_ylim(0,30)
for i,v in enumerate(values): ax.text(i,v+1,str(v),ha="center",weight="bold")
for ext in ("png","svg","pdf"):
    fig.savefig(GRAPHICS/f"grafico-tasa-limitacion-apim.{ext}",dpi=300 if ext=="png" else None,bbox_inches="tight")
plt.close(fig)

# Index
index = """# Índice académico de figuras y evidencias

## Convención de estados
- **Verificado**: evidencia capturada o resultado real reproducible.
- **Alternativa CLI**: portal no disponible para esa vista, Azure CLI proporcionó datos reales.
- **Pendiente**: no se realizó ni se infiere el resultado.

Las figuras deben citarse con su nombre de archivo. Las claves, tokens y secretos se excluyen.
"""
(ROOT / "INDICE-FIGURAS.md").write_text(index, encoding="utf-8")
(ROOT / "README.md").write_text("""# Capturas académicas - KIMORA Azure

Esta carpeta contiene evidencia real y trazable del despliegue académico. Los recursos creados se documentan mediante el portal, Azure CLI y capturas del ecommerce. Ninguna métrica pendiente se representa como resultado obtenido.

- Evidencia portal: carpetas 01-18.
- Evidencia original CLI: carpeta 21.
- Diagramas vectoriales y PNG/PDF: carpeta 19.
- Gráficos reales disponibles: carpeta 20.
""", encoding="utf-8")
