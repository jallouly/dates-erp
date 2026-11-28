"""Shared styles, palette and flowable helpers for the user guide PDF."""

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, Spacer, Table, TableStyle

# Palette mirrors the app: deep amber brand, warm stone neutrals.
BRAND_DARK = colors.HexColor("#78350F")
BRAND = colors.HexColor("#B45309")
BRAND_LIGHT = colors.HexColor("#FEF3C7")
BRAND_MID = colors.HexColor("#D97706")
INK = colors.HexColor("#292524")
MUTED = colors.HexColor("#78716C")
LINE = colors.HexColor("#E7E5E4")
STONE_BG = colors.HexColor("#FAFAF9")
RED = colors.HexColor("#B91C1C")
RED_BG = colors.HexColor("#FEF2F2")
GREEN = colors.HexColor("#15803D")
GREEN_BG = colors.HexColor("#F0FDF4")
BLUE = colors.HexColor("#1D4ED8")
BLUE_BG = colors.HexColor("#EFF6FF")

PAGE = A4
MARGIN_L = 20 * mm
MARGIN_R = 18 * mm
CONTENT_W = PAGE[0] - MARGIN_L - MARGIN_R

_ss = getSampleStyleSheet()


def _s(name, **kw):
    base = dict(fontName="Helvetica", fontSize=9.5, leading=13.2, textColor=INK)
    base.update(kw)
    return ParagraphStyle(name, **base)


S = {
    "cover_title": _s("cover_title", fontName="Helvetica-Bold", fontSize=30, leading=35,
                      textColor=colors.white, alignment=TA_CENTER),
    "cover_sub": _s("cover_sub", fontSize=13, leading=18,
                    textColor=colors.HexColor("#FDE68A"), alignment=TA_CENTER),
    "cover_meta": _s("cover_meta", fontSize=9.5, leading=15,
                     textColor=colors.HexColor("#E7E5E4"), alignment=TA_CENTER),
    "h1": _s("h1", fontName="Helvetica-Bold", fontSize=19, leading=23, textColor=BRAND_DARK,
             spaceBefore=0, spaceAfter=2),
    "h1num": _s("h1num", fontName="Helvetica-Bold", fontSize=10, leading=12, textColor=BRAND,
                spaceAfter=3),
    "h2": _s("h2", fontName="Helvetica-Bold", fontSize=12.5, leading=16, textColor=BRAND_DARK,
             spaceBefore=10, spaceAfter=5),
    "h3": _s("h3", fontName="Helvetica-Bold", fontSize=10, leading=14, textColor=INK,
             spaceBefore=9, spaceAfter=3),
    "body": _s("body", spaceAfter=5),
    "lead": _s("lead", fontSize=10.5, leading=15, textColor=colors.HexColor("#44403C"),
               spaceAfter=8),
    "bullet": _s("bullet", leftIndent=11, bulletIndent=2, spaceAfter=3),
    "step": _s("step", leftIndent=16, spaceAfter=4),
    "cell": _s("cell", fontSize=8.5, leading=11.5),
    "cellb": _s("cellb", fontName="Helvetica-Bold", fontSize=8.5, leading=11.5),
    "cellhead": _s("cellhead", fontName="Helvetica-Bold", fontSize=8, leading=10.5,
                   textColor=colors.white),
    "callout": _s("callout", fontSize=9, leading=13),
    "calloutb": _s("calloutb", fontName="Helvetica-Bold", fontSize=9, leading=13),
    "mono": _s("mono", fontName="Courier-Bold", fontSize=9, leading=13, textColor=BRAND_DARK),
    "toc": _s("toc", fontSize=10, leading=17),
    "tocb": _s("tocb", fontName="Helvetica-Bold", fontSize=10, leading=17, textColor=BRAND_DARK),
    "foot": _s("foot", fontSize=7.5, leading=10, textColor=MUTED),
}


def P(text, style="body"):
    return Paragraph(text, S[style])


def bullets(items, style="bullet"):
    return [Paragraph(t, S[style], bulletText="•") for t in items]


_step_num = _s("_step_num", fontName="Helvetica-Bold", fontSize=10.5, leading=13.2,
               textColor=BRAND, alignment=2)  # right-aligned


def steps(items):
    """Numbered steps as a borderless two-column table (number | instruction)."""
    rows = [[Paragraph(f"{i}.", _step_num), Paragraph(t, S["body"])]
            for i, t in enumerate(items, 1)]
    t = Table(rows, colWidths=[7 * mm, CONTENT_W - 7 * mm])
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (0, -1), 0),
        ("RIGHTPADDING", (0, 0), (0, -1), 4),
        ("LEFTPADDING", (1, 0), (1, -1), 0),
        ("RIGHTPADDING", (1, 0), (1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 1),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t


def table(head, rows, widths=None, font_size=8.5):
    """Standard data table with branded header row."""
    data = [[Paragraph(h, S["cellhead"]) for h in head]]
    for r in rows:
        data.append([c if hasattr(c, "wrapOn") else Paragraph(str(c), S["cell"]) for c in r])
    if widths is None:
        widths = [CONTENT_W / len(head)] * len(head)
    t = Table(data, colWidths=widths, repeatRows=1)
    style = [
        ("BACKGROUND", (0, 0), (-1, 0), BRAND_DARK),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("LINEBELOW", (0, 0), (-1, -2), 0.4, LINE),
        ("BOX", (0, 0), (-1, -1), 0.6, LINE),
    ]
    for i in range(1, len(data)):
        if i % 2 == 0:
            style.append(("BACKGROUND", (0, i), (-1, i), STONE_BG))
    t.setStyle(TableStyle(style))
    return t


def callout(kind, title, body_lines):
    """Coloured note box. kind: tip | warn | rule | info."""
    palette = {
        "tip": (GREEN, GREEN_BG, "TIP"),
        "warn": (RED, RED_BG, "IMPORTANT"),
        "rule": (BRAND, BRAND_LIGHT, "RULE"),
        "info": (BLUE, BLUE_BG, "NOTE"),
    }
    accent, bg, label = palette[kind]
    inner = [Paragraph(f"<font color='#{accent.hexval()[2:]}'><b>{label} &nbsp;|&nbsp; {title}</b></font>",
                       S["calloutb"])]
    for line in body_lines:
        inner.append(Spacer(1, 3))
        inner.append(Paragraph(line, S["callout"]))
    box = Table([[inner]], colWidths=[CONTENT_W])
    box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), bg),
        ("LINEBEFORE", (0, 0), (0, -1), 2.5, accent),
        ("BOX", (0, 0), (-1, -1), 0.5, accent),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    return box


_cmd_style = _s("_cmd", fontName="Courier-Bold", fontSize=9.5, leading=13,
                textColor=colors.HexColor("#1C1917"))


def cmd(text):
    """A command line the reader is meant to type, in a tinted box."""
    box = Table([[Paragraph(text, _cmd_style)]], colWidths=[CONTENT_W])
    box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F5F5F4")),
        ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#D6D3D1")),
        ("LINEBEFORE", (0, 0), (0, -1), 2.5, BRAND_MID),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    return box


def filecard(filename, description):
    """A 'double-click this file' card: the file name, then what it does."""
    inner = [
        Paragraph(f"<font name='Courier-Bold' size=11 color='#78350F'>{filename}</font>",
                  S["callout"]),
        Spacer(1, 4),
        Paragraph(description, S["callout"]),
    ]
    box = Table([[inner]], colWidths=[CONTENT_W])
    box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), BRAND_LIGHT),
        ("BOX", (0, 0), (-1, -1), 1.1, BRAND_MID),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
    ]))
    return box


def field_table(rows):
    """Two-column 'field -> what to enter' reference."""
    data = [[Paragraph("Field", S["cellhead"]), Paragraph("What to enter", S["cellhead"])]]
    for name, desc in rows:
        data.append([Paragraph(f"<b>{name}</b>", S["cell"]), Paragraph(desc, S["cell"])])
    t = Table(data, colWidths=[48 * mm, CONTENT_W - 48 * mm], repeatRows=1)
    style = [
        ("BACKGROUND", (0, 0), (-1, 0), BRAND_DARK),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("LINEBELOW", (0, 0), (-1, -2), 0.4, LINE),
        ("BOX", (0, 0), (-1, -1), 0.6, LINE),
        ("BACKGROUND", (0, 1), (0, -1), STONE_BG),
    ]
    t.setStyle(TableStyle(style))
    return t
