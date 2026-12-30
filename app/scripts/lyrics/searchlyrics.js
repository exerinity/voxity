// This file does not contain the logic for actually searching lyrics; but instead for the Search lyrics button

// the file for that is source.js

document.getElementById('searchlrclib').addEventListener('click', debounce(async () => {
    if (!navigator.onLine) {
        return throw_error('Go online to use this', 2);
    }
    if (!metadata.title && !metadata.artist) {
        return throw_error('No track playing!');
    }

    let lastResults = null;

    const searchFormHtml = () => `<div style="display: flex; flex-direction: column; gap: 0.75rem; margin: 1rem 0; text-align: left;">
            <input id="lrcse" placeholder="${escape_html(metadata.title)}"
                style="padding: 0.75rem; border-radius: 8px; border: 1px solid var(--control-br); background: var(--control-bg); color: var(--fg); font-size: 0.95rem;">
            <div style="display:flex; gap:0.5rem; justify-content:flex-end;">
                <button id="lrsea" style="background: #27ae60;">Search</button>
            </div><br>
            <i style="font-size:0.9rem; color:var(--muted-2);">You can leave it blank to search by the current track's title. If you already have LRC lyrics, either drag and drop the .lrc file to the dropzone, or use the <strong><i class="fa-solid fa-paste"></i> Paste lyrics</strong> button</i>
        </div>`;

    const modal = await msg(searchFormHtml(), 'Search for lyrics');

    function attachSearchForm(initialQuery) {
        setTimeout(() => {
            const sin = document.getElementById('lrcse');
            if (sin) sin.value = initialQuery !== undefined ? initialQuery : `${metadata.title || ''} ${metadata.artist || ''}`.trim();
            document.getElementById('lrsea')?.addEventListener('click', async () => {
                const q = (sin?.value || '').trim() || metadata.title;
                await doSearch(q);
            });
        }, 0);
    }

    function showSearchForm() {
        modal.setTitle('Search for lyrics');
        modal.setContent(searchFormHtml());
        attachSearchForm(metadata.title || '');
    }

    async function doSearch(query) {
        modal.setTitle('Searching...');
        try {
            const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(query)}`);
            const results = await res.json();
            if (!Array.isArray(results) || results.length === 0) {
                modal.setTitle('Search for lyrics');
                return throw_error('No results');
            }
            lastResults = results.slice(0, 10);
            showResults(lastResults);
        } catch (e) {
            modal.setTitle('Search for lyrics');
            throw_error(escape_html(e));
        }
    }

    function syncBadgeHtml(isSynced) {
        return isSynced
            ? `<span style="display:inline-block; margin-left:0.5rem; padding:1px 8px; border-radius:10px; font-size:0.7rem; font-weight:bold; background:#27ae60; color:#fff; vertical-align:middle;">SYNCED</span>`
            : `<span style="display:inline-block; margin-left:0.5rem; padding:1px 8px; border-radius:10px; font-size:0.7rem; font-weight:bold; background:#888; color:#fff; vertical-align:middle;">UNSYNCED</span>`;
    }

    function formatResultDuration(value) {
        const duration = Number(value);
        if (value === null || value === undefined || value === '' || !Number.isFinite(duration) || duration < 0) {
            return '--:--';
        }
        return form_time(duration);
    }

    function showResults(results) {
        modal.setTitle('Results');
        const listHtml = results.map(r => {
            const isSynced = !!r.syncedLyrics;
            return `<p data-id="${escape_html(r.id)}" style="cursor:pointer; margin:0.5rem 0;"><strong>${escape_html(r.trackName)}</strong> by ${escape_html(r.artistName)} (${escape_html(r.albumName)}) (${formatResultDuration(r.duration)})${syncBadgeHtml(isSynced)}</p>`;
        }).join('');
        modal.setContent(`<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
                <button id="back_to_search" style="padding:6px 10px; background:var(--btn-bg); border:none; border-radius:6px; cursor:pointer;">Back</button>
                <span>${results.length} result(s)</span>
            </div>
            <div style="max-height:300px; overflow-y:auto; border:1px solid var(--link); border-radius:8px; padding:0.75rem; background:var(--control-bg);">
                ${listHtml}
            </div>`);
        setTimeout(() => {
            document.getElementById('back_to_search')?.addEventListener('click', () => showSearchForm());
            document.querySelectorAll('[data-id]').forEach(p => {
                p.addEventListener('click', () => {
                    loadLrclibLyrics(p.dataset.id, results);
                });
            });
        }, 0);
    }

    async function loadLrclibLyrics(id, results) {
        modal.setTitle('Loading...');
        try {
            const res = await fetch(`https://lrclib.net/api/get/${id}`);
            const data = await res.json();
            if (data.syncedLyrics || data.plainLyrics) {
                showLyricsPreview(data, results);
            } else {
                throw_error('No lyrics found');
                showResults(results);
            }
        } catch (e) {
            modal.setTitle('Results');
            throw_error(escape_html(e));
        }
    }

    function showLyricsPreview(data, results) {
        modal.setContent(`<div style="max-height:300px; overflow-y:auto; border:1px solid var(--control-br); border-radius:8px; padding:0.75rem; background:var(--control-bg); color:var(--fg);">
                <pre style="white-space:pre-wrap; color:var(--fg);">${escape_html(data.syncedLyrics || data.plainLyrics)}</pre>
            </div>
            <div style="display:flex; gap:0.5rem; justify-content:flex-end; margin-top:1rem;">
                <button id="insert_lyrics" style="padding:10px 16px; background:#27ae60; color:var(--fg-strong); border:none; border-radius:6px; cursor:pointer;">Insert lyrics</button>
            </div>`);
        modal.setTitle('Preview lyrics');
        setTimeout(() => {
            try {
                const cont = modal.overlay?.querySelector('#msg-content');
                const foot = cont?.querySelector('div[style*="justify-content:flex-end"]');
                if (foot) {
                    const back = document.createElement('button');
                    back.textContent = 'Back';
                    back.style.cssText = 'padding:10px 16px; background:var(--btn-bg); color:var(--fg); border:none; border-radius:6px; cursor:pointer;';
                    foot.prepend(back);
                    back.addEventListener('click', () => showResults(results));
                }
            } catch { }
            document.getElementById('insert_lyrics')?.addEventListener('click', () => {
                let parsed = [];
                if (data?.syncedLyrics && typeof data.syncedLyrics === 'string') {
                    parsed = lrc_parse(data.syncedLyrics);
                } else if (data?.plainLyrics && typeof data.plainLyrics === 'string') {
                    parsed = data.plainLyrics.split('\n').map(line => ({ time: 0, text: line }));
                }
                parsed = (parsed || []).filter(l => l && typeof l.text === 'string').sort((a, b) => a.time - b.time);
                if (!parsed || parsed.length === 0) return throw_error('No usable lines found!');
                skipLyricsUpdate = false;
                try { isLyricsLoading = false; } catch { }
                lrc_wipe();
                lrc_data = parsed;
                update_lyrics();
                modal.setTitle('Inserted lyrics');
            });
        }, 0);
    }

    attachSearchForm(undefined);
}));
