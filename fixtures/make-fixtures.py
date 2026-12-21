from pathlib import Path

from docx import Document
from docx.shared import Pt

OUT = Path(__file__).resolve().parent
OUT.mkdir(exist_ok=True)


def add_body(document, text):
    paragraph = document.add_paragraph(text)
    paragraph.paragraph_format.space_after = Pt(10)
    return paragraph


word = Document()
word.add_heading("A Short Walk by the River", level=1)
add_body(
    word,
    "The river was calm that evening, and the path along its bank was empty. "
    "A cool wind moved through the tall grass. I walked slowly, listening to "
    "the water and thinking about the week behind me.",
)
word.add_heading("A Small Discovery", level=2)
add_body(
    word,
    "Near the old bridge, a small wooden box rested on the stones. Inside it "
    "was a note written in careful handwriting. It said that every walk leaves "
    "something behind, if only a quieter mind.",
)
add_body(
    word,
    "I carried that sentence home. Some words do not ask to be remembered; "
    "they simply stay.",
)
word.core_properties.title = "A Short Walk by the River"
word.save(OUT / "word-sample.docx")

pdf_source = Document()
pdf_source.add_heading("The Library at Dusk", level=0)
add_body(
    pdf_source,
    "The library was quiet at dusk. Amber light fell across the long tables, "
    "and the shelves seemed taller than they had in the morning.",
)
add_body(
    pdf_source,
    "Mara opened a book she had borrowed many times before. Its pages smelled "
    "of paper and rain. She read one paragraph, then closed her eyes and let "
    "the rhythm of the sentences settle.",
)
add_body(
    pdf_source,
    "Outside, the street lamps came on one by one. She decided to stay a "
    "little longer.",
)
pdf_source.core_properties.title = "The Library at Dusk"
pdf_source.save(OUT / "pdf-source.docx")

print("Generated fixtures:", OUT / "word-sample.docx", OUT / "pdf-source.docx")
