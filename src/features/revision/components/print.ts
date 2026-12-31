/** Prints a text, or saves it as a PDF from the same window. Written as text, never as HTML: what it holds stays text. */
export function printText(title: string, text: string, rtl: boolean) {
  const w = window.open("", "_blank", "width=700,height=800");
  if (!w) return;
  const head = w.document.createElement("h1"), body = w.document.createElement("pre");
  w.document.title = title;
  head.textContent = title;
  body.textContent = text;
  body.style.cssText = "white-space:pre-wrap;font:14px/1.5 system-ui";
  w.document.body.dir = rtl ? "rtl" : "ltr";
  w.document.body.append(head, body);
  w.print();
}
