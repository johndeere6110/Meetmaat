// Achtergrondtaak (module-worker): DWG erin, DXF eruit. Alles gebeurt op het toestel zelf.
import createModule from "./libredwg-web.js";
self.onmessage = async e => {
  try {
    let M;
    try { M = await createModule({ print() {}, printErr() {} }); } catch (err) { self.postMessage({ fout: "laden" }); return; }
    self.postMessage({ klaar: true });
    M.FS.writeFile("in.dwg", new Uint8Array(e.data));
    const code = M.dwg_write_dxf("in.dwg", "uit.dxf");
    // foutcodes van LibreDWG: onder 128 = iets overgeslagen, vanaf 128 = niet goed te lezen
    if (code >= 128 || !M.FS.analyzePath("uit.dxf", false).exists) { self.postMessage({ fout: "lezen", code }); return; }
    const uit = M.FS.readFile("uit.dxf");
    self.postMessage({ dxf: uit.buffer, code }, [uit.buffer]);
  } catch (err) { self.postMessage({ fout: "lezen", tekst: String(err && err.message || err) }); }
};
