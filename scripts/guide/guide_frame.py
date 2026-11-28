"""Cover page, running header/footer, and section-title helpers."""

from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.platypus import (BaseDocTemplate, Flowable, Frame, KeepTogether, PageBreak,
                                PageTemplate, Paragraph, Spacer, Table, TableStyle)

from guide_style import (BRAND, BRAND_DARK, BRAND_LIGHT, BRAND_MID, CONTENT_W, INK, LINE,
                         MARGIN_L, MARGIN_R, MUTED, PAGE, S, STONE_BG)

DOC_TITLE = "Date Company System"
DOC_SUB = "User Guide"


class GuideDoc(BaseDocTemplate):
    """Doc template that tracks the current section for the running header."""

    def __init__(self, path, **kw):
        super().__init__(path, pagesize=PAGE,
                         leftMargin=MARGIN_L, rightMargin=MARGIN_R,
                         topMargin=24 * mm, bottomMargin=18 * mm,
                         title=f"{DOC_TITLE} - {DOC_SUB}",
                         author="Date Company System",
                         subject="Operating manual for all staff roles", **kw)
        self.section = ""
        frame = Frame(MARGIN_L, 18 * mm, CONTENT_W,
                      PAGE[1] - 24 * mm - 18 * mm, id="body",
                      leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
        cover_frame = Frame(0, 0, PAGE[0], PAGE[1], id="cover",
                            leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
        self.addPageTemplates([
            PageTemplate(id="cover", frames=[cover_frame], onPage=_draw_cover),
            # onPageEnd, not onPage: the section marks for this page have been
            # drawn by then, so a chapter opener labels its own page correctly.
            PageTemplate(id="body", frames=[frame], onPageEnd=self._draw_furniture),
        ])

    def _draw_furniture(self, canvas, doc):
        canvas.saveState()
        w, h = PAGE
        # Running header
        canvas.setFillColor(BRAND_DARK)
        canvas.rect(0, h - 14 * mm, w, 14 * mm, stroke=0, fill=1)
        canvas.setFillColor(colors.white)
        canvas.setFont("Helvetica-Bold", 8.5)
        canvas.drawString(MARGIN_L, h - 9 * mm, DOC_TITLE.upper())
        canvas.setFont("Helvetica", 8.5)
        canvas.setFillColor(colors.HexColor("#FDE68A"))
        sec = getattr(doc, "section", "") or DOC_SUB
        canvas.drawRightString(w - MARGIN_R, h - 9 * mm, sec)
        # Footer
        canvas.setStrokeColor(LINE)
        canvas.setLineWidth(0.5)
        canvas.line(MARGIN_L, 13 * mm, w - MARGIN_R, 13 * mm)
        canvas.setFont("Helvetica", 7.5)
        canvas.setFillColor(MUTED)
        canvas.drawString(MARGIN_L, 9 * mm, f"{DOC_TITLE} {DOC_SUB}")
        canvas.drawRightString(w - MARGIN_R, 9 * mm, f"Page {doc.page - 1}")
        canvas.restoreState()


def _draw_cover(canvas, doc):
    """Background only — every element of the cover text sits in the flow, so
    nothing can collide with the artwork."""
    canvas.saveState()
    w, h = PAGE
    canvas.setFillColor(BRAND_DARK)
    canvas.rect(0, 0, w, h, stroke=0, fill=1)
    # Decorative bands well below the text block.
    canvas.setFillColor(BRAND)
    canvas.rect(0, h * 0.150, w, h * 0.035, stroke=0, fill=1)
    canvas.setFillColor(BRAND_MID)
    canvas.rect(0, h * 0.138, w, h * 0.012, stroke=0, fill=1)
    canvas.restoreState()


class SectionMark(Flowable):
    """Zero-height flowable that updates the running header text."""

    def __init__(self, name):
        super().__init__()
        self.name = name
        self.width = 0
        self.height = 0

    def wrap(self, aW, aH):
        return (0, 0)

    def draw(self):
        doc = getattr(self.canv, "_doctemplate", None)
        if doc is not None:
            doc.section = self.name


def _hairline(width_mm, color, total_mm):
    """Centred rule: blank | coloured | blank, so it centres inside any cell."""
    side = (total_mm - width_mm) / 2
    r = Table([["", "", ""]], colWidths=[side * mm, width_mm * mm, side * mm],
              rowHeights=[0.9])
    r.setStyle(TableStyle([("BACKGROUND", (1, 0), (1, 0), color),
                           ("LEFTPADDING", (0, 0), (-1, -1), 0),
                           ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                           ("TOPPADDING", (0, 0), (-1, -1), 0),
                           ("BOTTOMPADDING", (0, 0), (-1, -1), 0)]))
    return r


def cover(subtitle_lines, meta_lines):
    """Cover-page flowables (rendered inside the full-bleed cover frame)."""
    inner_mm = (PAGE[0] - 36 * mm) / mm
    inner = inner_mm * mm
    block = [Spacer(1, PAGE[1] * 0.26),
             Paragraph(DOC_TITLE, S["cover_title"]),
             Spacer(1, 8),
             Paragraph(DOC_SUB, S["cover_sub"]),
             Spacer(1, 18),
             _hairline(64, colors.HexColor("#FDE68A"), inner_mm),
             Spacer(1, 18)]
    for line in subtitle_lines:
        block.append(Paragraph(line, S["cover_meta"]))
        block.append(Spacer(1, 5))
    block.append(Spacer(1, 46))
    for line in meta_lines:
        block.append(Paragraph(line, S["cover_meta"]))
        block.append(Spacer(1, 3))
    holder = Table([[block]], colWidths=[inner])
    holder.hAlign = "CENTER"
    holder.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))
    return [holder]


def h1(number, title, blurb=None):
    """Chapter opener: number, rule, title, optional lead paragraph."""
    bits = [SectionMark(title),
            Paragraph(f"SECTION {number}", S["h1num"]),
            Paragraph(title, S["h1"])]
    rule = Table([[""]], colWidths=[CONTENT_W], rowHeights=[2])
    rule.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), BRAND_MID),
                              ("LEFTPADDING", (0, 0), (-1, -1), 0),
                              ("RIGHTPADDING", (0, 0), (-1, -1), 0)]))
    bits += [Spacer(1, 4), rule, Spacer(1, 9)]
    if blurb:
        bits.append(Paragraph(blurb, S["lead"]))
    return KeepTogether(bits)


def h2(title):
    return KeepTogether([Paragraph(title, S["h2"])])


def h3(title):
    return Paragraph(title, S["h3"])


def toc_rows(entries):
    """entries: list of (number, title, page-or-None)."""
    data = []
    for num, title, _ in entries:
        data.append([Paragraph(f"<b>{num}</b>", S["tocb"]),
                     Paragraph(title, S["toc"])])
    t = Table(data, colWidths=[14 * mm, CONTENT_W - 14 * mm])
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
        ("LINEBELOW", (0, 0), (-1, -2), 0.3, LINE),
    ]))
    return t
