# -*- coding: utf-8 -*-
"""Low-level python-docx helpers for the report. Formatting mirrors the
reference report (docs/_preview/ref.docx): A4, 宋体 12pt body, 黑体 headings,
Times New Roman for Latin, thin three-line tables, centered 图N/表N captions."""
from __future__ import annotations

import re

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor, Twips

BODY_FONT = "宋体"
HEAD_FONT = "黑体"
LATIN = "Times New Roman"
KAI = "楷体"


def _el(tag, **attrs):
    e = OxmlElement(tag)
    for k, v in attrs.items():
        e.set(qn(k), str(v))
    return e


def set_run_font(run, east=BODY_FONT, size=12, bold=False, color=None, latin=LATIN, italic=False):
    run.font.name = latin
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    if color:
        run.font.color.rgb = RGBColor.from_string(color)
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.insert(0, rfonts)
    rfonts.set(qn("w:ascii"), latin)
    rfonts.set(qn("w:hAnsi"), latin)
    rfonts.set(qn("w:eastAsia"), east)
    return run


def _spacing(p, line=None, before=None, after=None, rule="auto"):
    pf = p.paragraph_format
    if line is not None:
        pf.line_spacing = line / 240.0
    if before is not None:
        pf.space_before = Pt(before / 20.0)
    if after is not None:
        pf.space_after = Pt(after / 20.0)
    # python-docx line_spacing with float writes lineRule=auto
    return p


def _indent(p, first_line=None, first_chars=None, left=None, right=None):
    ppr = p._p.get_or_add_pPr()
    ind = ppr.find(qn("w:ind"))
    if ind is None:
        ind = OxmlElement("w:ind")
        ppr.append(ind)
    if first_line is not None:
        ind.set(qn("w:firstLine"), str(first_line))
        # Normal style carries firstLineChars=200; Word lets the *Chars value win over
        # firstLine, so an explicit first_line=0 must clear it or table cells get a
        # 2-character first-line indent and clip narrow columns.
        ind.set(qn("w:firstLineChars"), str(0 if first_chars is None else first_chars))
    elif first_chars is not None:
        ind.set(qn("w:firstLineChars"), str(first_chars))
    if left is not None:
        ind.set(qn("w:left"), str(left))
    if right is not None:
        ind.set(qn("w:right"), str(right))
    return p


# --------------------------------------------------------------------------- document setup


def new_document():
    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Twips(11906)
    sec.page_height = Twips(16838)
    for side in ("top_margin", "bottom_margin", "left_margin", "right_margin"):
        setattr(sec, side, Twips(1417))
    sec.header_distance = Twips(720)
    sec.footer_distance = Twips(720)
    _setup_styles(doc)
    return doc


def _style_fonts(style, east, size, bold=False, color="000000"):
    style.font.name = LATIN
    style.font.size = Pt(size)
    style.font.bold = bold
    style.font.color.rgb = RGBColor.from_string(color)
    rpr = style.element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.insert(0, rfonts)
    for attr in ("w:ascii", "w:hAnsi"):
        rfonts.set(qn(attr), LATIN)
    rfonts.set(qn("w:eastAsia"), east)


def _setup_styles(doc):
    styles = doc.styles
    normal = styles["Normal"]
    _style_fonts(normal, BODY_FONT, 12)
    pf = normal.paragraph_format
    pf.line_spacing = 1.5
    pf.space_before = Pt(0)
    pf.space_after = Pt(0)
    pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    ppr = normal.element.get_or_add_pPr()
    ind = OxmlElement("w:ind")
    ind.set(qn("w:firstLine"), "480")
    ind.set(qn("w:firstLineChars"), "200")
    ppr.append(ind)
    for name, size, before, after in (("Heading 1", 16, 280, 120), ("Heading 2", 14, 220, 100), ("Heading 3", 12, 180, 80)):
        st = styles[name]
        _style_fonts(st, HEAD_FONT, size, bold=True)
        st.font.color.rgb = RGBColor.from_string("000000")
        pf = st.paragraph_format
        pf.space_before = Pt(before / 20.0)
        pf.space_after = Pt(after / 20.0)
        pf.line_spacing = 1.2
        pf.keep_with_next = True
        pf.alignment = WD_ALIGN_PARAGRAPH.LEFT
        ppr = st.element.get_or_add_pPr()
        ind = ppr.find(qn("w:ind"))
        if ind is None:
            ind = OxmlElement("w:ind")
            ppr.append(ind)
        ind.set(qn("w:firstLine"), "0")
    footer = styles["Footer"]
    _style_fonts(footer, BODY_FONT, 10.5)
    footer.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    # ask Word to refresh fields (TOC / PAGE) when the document opens
    settings = doc.settings.element
    if settings.find(qn("w:updateFields")) is None:
        uf = OxmlElement("w:updateFields")
        uf.set(qn("w:val"), "true")
        settings.append(uf)


def add_footer_page_number(section):
    footer = section.footer
    footer.is_linked_to_previous = False
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.style = footer.part.document.styles["Footer"] if False else p.style
    _indent(p, first_line=0)
    for kind, text in (("begin", None), ("instr", " PAGE "), ("separate", None), ("text", "1"), ("end", None)):
        r = p.add_run()
        if kind == "begin":
            r._r.append(_el("w:fldChar", **{"w:fldCharType": "begin", "w:dirty": "true"}))
        elif kind == "instr":
            it = OxmlElement("w:instrText")
            it.set(qn("xml:space"), "preserve")
            it.text = text
            r._r.append(it)
        elif kind == "separate":
            r._r.append(_el("w:fldChar", **{"w:fldCharType": "separate"}))
        elif kind == "text":
            set_run_font(r, size=10.5)
            r.text = text
        else:
            r._r.append(_el("w:fldChar", **{"w:fldCharType": "end"}))
    return p


# --------------------------------------------------------------------------- block helpers


class Report:
    def __init__(self):
        self.doc = new_document()
        self.table_no = 0
        self.figure_no = 0
        self.fig_caps = []
        self.tab_caps = []
        self.toc_entries = []

    # ---- paragraphs
    def h1(self, text):
        p = self.doc.add_paragraph(style="Heading 1")
        r = p.add_run(text)
        set_run_font(r, east=HEAD_FONT, size=16, bold=True)
        return p

    def h2(self, text):
        p = self.doc.add_paragraph(style="Heading 2")
        r = p.add_run(text)
        set_run_font(r, east=HEAD_FONT, size=14, bold=True)
        return p

    def h3(self, text):
        p = self.doc.add_paragraph(style="Heading 3")
        r = p.add_run(text)
        set_run_font(r, east=HEAD_FONT, size=12, bold=True)
        return p

    def p(self, text, bold=False, size=12, align=None, indent=True, space_after=None, color=None):
        """Body paragraph. `text` may contain **bold** markers."""
        para = self.doc.add_paragraph()
        _spacing(para, line=360, before=0, after=0 if space_after is None else space_after)
        if not indent:
            _indent(para, first_line=0)
        if align == "center":
            para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        elif align == "left":
            para.alignment = WD_ALIGN_PARAGRAPH.LEFT
        else:
            # Code-heavy paragraphs are stretched badly by justification (long
            # ASCII identifiers / URLs); left-align those, justify pure Chinese.
            has_long_latin = bool(re.search(r"[A-Za-z0-9_./:\-]{16,}", text))
            para.alignment = WD_ALIGN_PARAGRAPH.LEFT if has_long_latin else WD_ALIGN_PARAGRAPH.JUSTIFY
        self._rich(para, text, east=BODY_FONT, size=size, bold=bold, color=color)
        return para

    def bullet(self, text, size=12):
        para = self.doc.add_paragraph()
        _spacing(para, line=360, before=0, after=0)
        _indent(para, first_line=0, left=480)
        para.alignment = WD_ALIGN_PARAGRAPH.LEFT if re.search(r"[A-Za-z0-9_./:\-]{16,}", text) else WD_ALIGN_PARAGRAPH.JUSTIFY
        r = para.add_run("• ")
        set_run_font(r, size=size)
        self._rich(para, text, east=BODY_FONT, size=size)
        return para

    def _rich(self, para, text, east=BODY_FONT, size=12, bold=False, color=None):
        """Inline markup: **bold** and `code` (Consolas, slightly smaller)."""
        self._rich_tokens(para, text, east=east, size=size, bold=bold, color=color)

    def _rich_tokens(self, para, text, east=BODY_FONT, size=12, bold=False, color=None):
        token_re = re.compile(r"(\*\*.*?\*\*|`[^`]*`)")
        pos = 0
        for m in token_re.finditer(text):
            if m.start() > pos:
                r = para.add_run(text[pos:m.start()])
                set_run_font(r, east=east, size=size, bold=bold, color=color)
            tok = m.group(0)
            if tok.startswith("**"):
                r = para.add_run(tok[2:-2])
                set_run_font(r, east=east, size=size, bold=True, color=color)
            else:
                r = para.add_run(tok[1:-1])
                set_run_font(r, east="宋体", size=max(size - 1.5, 7.5), bold=bold, color="1f2937", latin="Consolas")
            pos = m.end()
        if pos < len(text):
            r = para.add_run(text[pos:])
            set_run_font(r, east=east, size=size, bold=bold, color=color)

    def code(self, text, size=8.5):
        """Monospace code block, no first-line indent, light grey shading."""
        for line in text.strip("\n").splitlines():
            para = self.doc.add_paragraph()
            _spacing(para, line=240, before=0, after=0)
            _indent(para, first_line=0)
            para.alignment = WD_ALIGN_PARAGRAPH.LEFT
            ppr = para._p.get_or_add_pPr()
            shd = OxmlElement("w:shd")
            shd.set(qn("w:val"), "clear")
            shd.set(qn("w:color"), "auto")
            shd.set(qn("w:fill"), "F3F4F6")
            ppr.append(shd)
            r = para.add_run(line if line else " ")
            r.font.name = "Consolas"
            r.font.size = Pt(size)
            rpr = r._element.get_or_add_rPr()
            rf = rpr.find(qn("w:rFonts"))
            if rf is None:
                rf = OxmlElement("w:rFonts")
                rpr.insert(0, rf)
            rf.set(qn("w:ascii"), "Consolas")
            rf.set(qn("w:hAnsi"), "Consolas")
            rf.set(qn("w:eastAsia"), "宋体")
        self._spacer(40)

    def _spacer(self, twips=80):
        para = self.doc.add_paragraph()
        _spacing(para, line=240, before=0, after=0)
        _indent(para, first_line=0)
        para.paragraph_format.space_after = Pt(twips / 20.0)
        return para

    # ---- captions
    def table_caption(self, title):
        self.table_no += 1
        text = f"表{self.table_no}　{title}"
        para = self.doc.add_paragraph()
        _spacing(para, line=240, before=80, after=80)
        _indent(para, first_line=0)
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        para.paragraph_format.keep_with_next = True
        r = para.add_run(text)
        set_run_font(r, size=10.5)
        self.tab_caps.append(text)
        return para

    def figure_caption(self, title):
        self.figure_no += 1
        text = f"图{self.figure_no}　{title}"
        para = self.doc.add_paragraph()
        _spacing(para, line=240, before=80, after=160)
        _indent(para, first_line=0)
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = para.add_run(text)
        set_run_font(r, size=10.5)
        self.fig_caps.append(text)
        return para

    # ---- tables
    def table(self, title, headers, rows, widths=None, first_col_center=True, size=10.5, align_left_cols=None):
        """Three-line table. `rows` is a list of lists of strings."""
        self.table_caption(title)
        ncol = len(headers)
        table = self.doc.add_table(rows=1 + len(rows), cols=ncol)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        tbl = table._tbl
        tblPr = tbl.tblPr
        # fixed layout
        layout = OxmlElement("w:tblLayout")
        layout.set(qn("w:type"), "fixed")
        tblPr.append(layout)
        # borders: top/bottom single, others none
        borders = OxmlElement("w:tblBorders")
        for edge, val, sz in (("top", "single", 12), ("bottom", "single", 12), ("left", "none", 0),
                              ("right", "none", 0), ("insideH", "none", 0), ("insideV", "none", 0)):
            e = OxmlElement(f"w:{edge}")
            e.set(qn("w:val"), val)
            e.set(qn("w:sz"), str(sz))
            e.set(qn("w:space"), "0")
            e.set(qn("w:color"), "000000" if val == "single" else "auto")
            borders.append(e)
        tblPr.append(borders)
        look = OxmlElement("w:tblLook")
        for k, v in (("w:firstColumn", "1"), ("w:firstRow", "1"), ("w:lastColumn", "0"), ("w:lastRow", "0"),
                     ("w:noHBand", "0"), ("w:noVBand", "1"), ("w:val", "04A0")):
            look.set(qn(k), v)
        tblPr.append(look)
        if widths is None:
            total = 9072
            widths = [total // ncol] * ncol
        else:
            s = sum(widths)
            widths = [int(w * 9072 / s) for w in widths]
        grid = tbl.tblGrid
        for gc, w in zip(grid.findall(qn("w:gridCol")), widths):
            gc.set(qn("w:w"), str(w))
        align_left_cols = set(align_left_cols or [])
        for ri, row in enumerate([headers] + rows):
            tr = table.rows[ri]
            trPr = tr._tr.get_or_add_trPr()
            trPr.append(OxmlElement("w:cantSplit"))
            if ri == 0:
                trPr.append(OxmlElement("w:tblHeader"))
            for ci in range(ncol):
                cell = tr.cells[ci]
                cell.width = Twips(widths[ci])
                tcPr = cell._tc.get_or_add_tcPr()
                tcW = tcPr.find(qn("w:tcW"))
                if tcW is None:
                    tcW = OxmlElement("w:tcW")
                    tcPr.insert(0, tcW)
                tcW.set(qn("w:type"), "dxa")
                tcW.set(qn("w:w"), str(widths[ci]))
                cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
                if ri == 0:
                    cb = OxmlElement("w:tcBorders")
                    b = OxmlElement("w:bottom")
                    b.set(qn("w:val"), "single")
                    b.set(qn("w:sz"), "6")
                    b.set(qn("w:space"), "0")
                    b.set(qn("w:color"), "000000")
                    cb.append(b)
                    tcPr.append(cb)
                para = cell.paragraphs[0]
                _spacing(para, line=240, before=40, after=40)
                _indent(para, first_line=0, left=0, right=0)
                if ri == 0:
                    para.alignment = WD_ALIGN_PARAGRAPH.CENTER
                elif ci == 0 and first_col_center and 0 not in align_left_cols:
                    para.alignment = WD_ALIGN_PARAGRAPH.CENTER
                elif ci in align_left_cols:
                    para.alignment = WD_ALIGN_PARAGRAPH.LEFT
                else:
                    para.alignment = WD_ALIGN_PARAGRAPH.LEFT
                text = "" if ci >= len(row) else str(row[ci])
                self._rich(para, text, east=BODY_FONT, size=size, bold=(ri == 0))
        self._spacer(120)
        return table

    # ---- figures
    def figure(self, image_path, caption, width_cm=15.2):
        para = self.doc.add_paragraph()
        _spacing(para, line=240, before=120, after=0)
        _indent(para, first_line=0)
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        para.paragraph_format.keep_with_next = True
        run = para.add_run()
        run.add_picture(str(image_path), width=Cm(width_cm))
        self.figure_caption(caption)
        return para

    # ---- cover / toc / section break
    def cover(self, title, subtitle, lines):
        doc = self.doc
        p = doc.add_paragraph()
        _spacing(p, before=2400, after=120)
        _indent(p, first_line=0)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(title)
        set_run_font(r, east=HEAD_FONT, size=26, bold=True)
        p = doc.add_paragraph()
        _spacing(p, after=2400)
        _indent(p, first_line=0)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(subtitle)
        set_run_font(r, east=KAI, size=14)
        for line in lines:
            p = doc.add_paragraph()
            _spacing(p, after=120)
            _indent(p, first_line=0)
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = p.add_run(line)
            set_run_font(r, east=BODY_FONT, size=12)
        self._section_break()

    def toc_page(self):
        doc = self.doc
        p = doc.add_paragraph()
        _spacing(p, before=240, after=240)
        _indent(p, first_line=0)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run("目　　录")
        set_run_font(r, east=HEAD_FONT, size=16, bold=True)
        p = doc.add_paragraph()
        _spacing(p, line=240, after=0)
        _indent(p, first_line=0)
        r = p.add_run()
        r._r.append(_el("w:fldChar", **{"w:fldCharType": "begin", "w:dirty": "true"}))
        r = p.add_run()
        it = OxmlElement("w:instrText")
        it.set(qn("xml:space"), "preserve")
        it.text = ' TOC \\o "1-2" \\h \\z \\u '
        r._r.append(it)
        r = p.add_run()
        r._r.append(_el("w:fldChar", **{"w:fldCharType": "separate"}))
        r = p.add_run("目录为自动域，打开文档后自动更新；如未显示，请全选后按 F9 更新")
        set_run_font(r, size=10.5, color="595959")
        r = p.add_run()
        r._r.append(_el("w:fldChar", **{"w:fldCharType": "end"}))
        self._section_break()

    def _section_break(self):
        """Insert a continuous-next-page section break carried by an empty paragraph."""
        doc = self.doc
        body = doc.element.body
        p = doc.add_paragraph()
        _spacing(p, line=240, before=0, after=0)
        _indent(p, first_line=0)
        ppr = p._p.get_or_add_pPr()
        sectPr = OxmlElement("w:sectPr")
        pgSz = OxmlElement("w:pgSz")
        pgSz.set(qn("w:w"), "11906")
        pgSz.set(qn("w:h"), "16838")
        sectPr.append(pgSz)
        pgMar = OxmlElement("w:pgMar")
        for k, v in (("w:top", "1417"), ("w:right", "1417"), ("w:bottom", "1417"), ("w:left", "1417"),
                     ("w:header", "720"), ("w:footer", "720"), ("w:gutter", "0")):
            pgMar.set(qn(k), v)
        sectPr.append(pgMar)
        cols = OxmlElement("w:cols")
        cols.set(qn("w:space"), "720")
        sectPr.append(cols)
        dg = OxmlElement("w:docGrid")
        dg.set(qn("w:linePitch"), "360")
        sectPr.append(dg)
        ppr.append(sectPr)

    def start_body(self):
        """Configure the final (body) section: footer with page number restarting at 1."""
        doc = self.doc
        body_sectPr = doc.element.body.find(qn("w:sectPr"))
        # python-docx Document() has a trailing sectPr; ensure it is the body one
        sec = doc.sections[-1]
        add_footer_page_number(sec)
        pgNum = OxmlElement("w:pgNumType")
        pgNum.set(qn("w:start"), "1")
        # insert after pgMar
        body_sectPr.append(pgNum)

    def save(self, path):
        self.doc.save(str(path))
