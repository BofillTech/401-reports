/* Shared passcode gate for the 401 dashboards.
   Calls the passcode-checked RPCs (<name>_g). The passcode is kept in sessionStorage only. */
(function(){
  var KEY = "ldbr_pass";
  var G = window.LDBR_GATE = {};
  G.get = function(){ try{ return sessionStorage.getItem(KEY) || ""; }catch(e){ return ""; } };
  G.set = function(v){ try{ sessionStorage.setItem(KEY, v); }catch(e){} };
  G.clear = function(){ try{ sessionStorage.removeItem(KEY); }catch(e){} };

  /* Ask for the passcode in a small dialog. Resolves with the text, or "" if cancelled. */
  G.ask = function(note){
    return new Promise(function(resolve){
      var ov = document.createElement("div");
      ov.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:99999;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif";
      var box = document.createElement("div");
      box.style.cssText = "background:#fff;color:#111;border-radius:12px;padding:22px;width:min(92vw,360px);box-shadow:0 10px 40px rgba(0,0,0,.4)";
      box.innerHTML = '<h3 style="margin:0 0 6px;font-size:18px">🔒 Passcode</h3>' +
        '<p style="margin:0 0 12px;font-size:14px;color:#444"></p>' +
        '<input type="password" autocomplete="off" placeholder="Passcode" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #bbb;border-radius:8px;font-size:15px">' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">' +
        '<button type="button" data-x="cancel" style="padding:8px 14px;border:1px solid #bbb;background:#fff;border-radius:8px;cursor:pointer">Cancel</button>' +
        '<button type="button" data-x="ok" style="padding:8px 14px;border:0;background:#1a5fb4;color:#fff;border-radius:8px;cursor:pointer">Unlock</button></div>';
      box.querySelector("p").textContent = note || "Enter the access passcode to continue.";
      ov.appendChild(box); document.body.appendChild(ov);
      var inp = box.querySelector("input"); inp.focus();
      function done(v){ document.body.removeChild(ov); resolve(v); }
      box.querySelector('[data-x="ok"]').onclick = function(){ done(inp.value.trim()); };
      box.querySelector('[data-x="cancel"]').onclick = function(){ done(""); };
      inp.addEventListener("keydown", function(e){ if(e.key === "Enter") done(inp.value.trim()); if(e.key === "Escape") done(""); });
    });
  };

  /* Call a passcode-checked RPC. Always resolves to a fetch-like object:
     { ok, status, json() }. ok is false when locked, wrong passcode, or the call failed. */
  G.rpc = async function(base, anon, name, args){
    var pass = G.get();
    var show = !(args && args.p_rows);   /* write calls (queue) prompt for themselves */
    if(!pass){ if(show) G.unlockButton(); return { ok:false, status:401, locked:true, json:async function(){ return {error:"locked"}; } }; }
    var body = Object.assign({ p_pass: pass }, args || {});
    var res = await fetch(base + "/rest/v1/rpc/" + name, { method:"POST",
      headers:{ "apikey":anon, "Authorization":"Bearer "+anon, "Content-Type":"application/json" },
      body: JSON.stringify(body) });
    if(!res.ok) return res;
    var data = await res.json();
    if(data && data.error){
      if(data.error === "bad_passcode" || data.error === "locked_out") G.clear();
      if(show) G.unlockButton();
      return { ok:false, status:403, locked:true, error:data.error, json:async function(){ return data; } };
    }
    return { ok:true, status:200, json:async function(){ return data; } };
  };

  /* Small "Unlock live figures" button for the read-only dashboards. Reloads the page after a passcode is entered. */
  G.unlockButton = function(){
    if(G.get() || document.getElementById("ldbr-unlock")) return;
    var b = document.createElement("button"); b.id = "ldbr-unlock";
    b.type = "button"; b.textContent = "🔒 Unlock live figures";
    b.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:9999;padding:9px 14px;border:0;border-radius:999px;background:#1a5fb4;color:#fff;font-size:14px;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.3)";
    b.onclick = async function(){
      var v = await G.ask("Enter the access passcode to show live figures.");
      if(v){ G.set(v); location.reload(); }
    };
    document.body.appendChild(b);
  };
})();
