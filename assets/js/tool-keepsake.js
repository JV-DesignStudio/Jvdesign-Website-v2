/* JVDS shared keepsake strip renderer (A3322).
   Renders the local "My Creations" / "My Effects" chips used by the
   browser tools. Each tool owns its storage; this only builds the strip so
   the markup and accessibility stay consistent. No account, no network. */
(function () {
  'use strict';

  function clearAndMessage(list, text, style) {
    list.innerHTML = '';
    var span = document.createElement('span');
    span.style.cssText = style || '';
    span.textContent = text;
    list.appendChild(span);
  }

  function render(opts) {
    if (!opts || !opts.list) return;
    var items = Array.isArray(opts.items) ? opts.items.filter(Boolean) : [];
    if (opts.max) items = items.slice(0, opts.max);
    if (!items.length) {
      clearAndMessage(opts.list, opts.emptyText || 'Nothing saved yet.', opts.emptyStyle);
      return;
    }
    opts.list.innerHTML = '';
    items.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      if (opts.itemClass) b.className = opts.itemClass;
      if (opts.itemStyle) b.style.cssText = opts.itemStyle;
      b.setAttribute('aria-label', (opts.action || 'Open') + ': ' + (item.title || 'Untitled'));

      if (item.thumb) {
        var img = document.createElement('img');
        img.src = item.thumb;
        img.alt = '';
        img.width = opts.thumbW || 24;
        img.height = opts.thumbH || 13;
        img.style.cssText = opts.thumbStyle || 'width:24px;height:13px;border-radius:3px;object-fit:cover;flex-shrink:0;';
        b.appendChild(img);
      }

      var title = document.createElement('span');
      if (opts.titleClass) title.className = opts.titleClass;
      if (opts.titleStyle) title.style.cssText = opts.titleStyle;
      title.textContent = item.title || 'Untitled';
      b.appendChild(title);

      if (item.meta) {
        var meta = document.createElement('span');
        if (opts.metaClass) meta.className = opts.metaClass;
        if (opts.metaStyle) meta.style.cssText = opts.metaStyle;
        meta.textContent = item.meta;
        b.appendChild(meta);
      }

      b.addEventListener('click', function () {
        try { if (opts.onOpen) opts.onOpen(item); } catch (e) {}
      });
      opts.list.appendChild(b);
    });

    if (opts.cert) {
      var first = items[0] || {};
      opts.cert.href = 'certificate.html?title=' + encodeURIComponent(first.title || 'My creation');
    }
  }

  window.JVDSKeepsake = { render: render };
})();
