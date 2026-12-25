// In thẳng từ trình duyệt (MacBook ở quầy): mở hộp thoại in của máy với đúng một tấm, khổ 10 × 15 cm, không lề.
let last = null; // { frame, url } của lần in gần nhất
export function clearPrint() {
  if (!last) return;
  last.frame.remove();
  URL.revokeObjectURL(last.url);
  last = null;
}
// Ảnh ngang thì trang giấy cũng ngang. Máy chọn khổ giấy khác thì ảnh tự co cho vừa, không cắt.
export const printPage = (url, name, wide) => `<!doctype html><title>${name}</title><style>@page{size:${wide ? '6in 4in' : '4in 6in'};margin:0}html,body{margin:0;height:100%;overflow:hidden;background:#fff}img{display:block;width:100vw;height:100vh;object-fit:contain}</style><img src="${url}">`;
export async function printFile(file) {
  clearPrint();
  const url = URL.createObjectURL(file), frame = document.createElement('iframe');
  last = { frame, url };
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none'; // display:none thì Safari in ra trang trắng
  const img = new Image();
  img.src = url;
  await img.decode();
  const ready = new Promise((ok) => { frame.onload = ok; });
  frame.srcdoc = printPage(url, file.name.replace(/\.\w+$/, ''), img.naturalWidth > img.naturalHeight);
  document.body.appendChild(frame);
  await ready;
  await frame.contentDocument.images[0].decode();
  frame.contentWindow.focus();
  frame.contentWindow.print();
}
