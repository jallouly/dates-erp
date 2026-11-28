"""Builds the Date Company System user guide PDF."""

import sys
from datetime import date

from reportlab.platypus import CondPageBreak, NextPageTemplate, PageBreak

import content_a
import content_b
import content_c
import content_d
from guide_frame import PAGE, GuideDoc, cover

# Usable height of the body frame; a page with at least this much room is
# effectively empty, so a section break there would only add a blank page.
FRAME_H = PAGE[1] - 24 * 2.8346 - 18 * 2.8346  # top/bottom margins in mm -> pt


def soften_breaks(flowables):
    """Turn section PageBreaks into conditional breaks so no blank pages appear."""
    return [CondPageBreak(FRAME_H - 6) if isinstance(f, PageBreak) else f
            for f in flowables]

OUT = sys.argv[1] if len(sys.argv) > 1 else "user-guide.pdf"

story = []
story += cover(
    ["<b>Operating manual for every role</b>",
     "Super office &nbsp;&middot;&nbsp; Office &nbsp;&middot;&nbsp; HR &nbsp;&middot;&nbsp; Sales",
     "Purchasing &nbsp;&middot;&nbsp; Sorting &nbsp;&middot;&nbsp; Packing &nbsp;&middot;&nbsp; Logistics"],
    ["Covers the complete system: catalog, stock, batches,",
     "traceability, approvals, payroll and reports.",
     "",
     f"Version 1.0 &nbsp;&middot;&nbsp; {date.today().strftime('%d %B %Y')}"],
)
story.append(NextPageTemplate("body"))
story.append(PageBreak())

for mod in (content_a, content_b, content_c, content_d):
    story += soften_breaks(mod.build())

doc = GuideDoc(OUT)
doc.build(story)
print(f"Wrote {OUT}")
