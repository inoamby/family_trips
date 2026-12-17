// Shared by the planner and map details. Each view owns its wrapper and empty state.
function renderPlanCard(data, { optionChar, checklistPrefix, sourceNote, notesHtml, showLogisticsHeading, escapeHtml, htmlLink }) {
    const themeColor = optionChar === 'A' ? 'text-nature' : 'text-action';
    return `
        <div class="mb-5 bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-100 relative">
            <div class="absolute -top-3 right-5 bg-white px-3 py-1 rounded-full shadow-md text-[10px] font-black uppercase tracking-widest border border-slate-100 ${themeColor}">Option ${optionChar}</div>
            <h2 class="text-2xl font-black text-slate-800 leading-tight mb-4 pr-16 flex items-center gap-3">
                ${escapeHtml(data.title)}
                ${data.mapLink ? `<a href="${htmlLink(data.mapLink)}" target="_blank" class="text-blue-500 hover:text-blue-700 transition" title="Open in Maps">
                    <i class="fa-solid fa-map-location-dot text-lg"></i>
                </a>` : ''}
            </h2>
            <div class="flex flex-wrap gap-2 mb-4">
                ${data.tags.map(tag => `<span class="text-xs sm:text-sm px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-600 shadow-sm flex items-center">${escapeHtml(tag)}</span>`).join('')}
            </div>
            <p class="text-slate-600 text-sm sm:text-base leading-relaxed font-medium mb-4">${escapeHtml(data.desc)}</p>
            ${sourceNote ? `<p class="text-xs text-slate-500 mt-3">${escapeHtml(sourceNote)}</p>` : ''}
            ${notesHtml}

            <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-inner">
                ${showLogisticsHeading ? '<h3 class="text-sm font-black uppercase text-slate-700 mb-4 flex items-center"><i class="fa-solid fa-clipboard-list mr-2 opacity-70"></i> Logistics & Gear</h3>' : ''}
                <div class="flex items-start gap-3 mb-4">
                    <div class="bg-amber-100 text-amber-600 w-8 h-8 rounded-lg shrink-0 flex items-center justify-center mt-0.5"><i class="fa-regular fa-clock"></i></div>
                    <div><p class="text-[10px] uppercase font-bold text-slate-500">Travel Time Break Down</p><p class="text-sm font-semibold text-slate-800">${escapeHtml(data.logistics.travelTime)}</p></div>
                </div>
                ${data.logistics.rvAccess ? `<div class="flex items-start gap-3 mb-4">
                    <div class="bg-blue-100 text-blue-600 w-8 h-8 rounded-lg shrink-0 flex items-center justify-center mt-0.5"><i class="fa-solid fa-van-shuttle"></i></div>
                    <div><p class="text-[10px] uppercase font-bold text-slate-500">RV Access</p><p class="text-sm font-semibold text-slate-800">${escapeHtml(data.logistics.rvAccess)}</p></div>
                </div>` : ''}
                <div class="flex items-start gap-3 mb-4">
                    <div class="bg-rose-100 text-rose-600 w-8 h-8 rounded-lg shrink-0 flex items-center justify-center mt-0.5"><i class="fa-solid fa-baby-carriage"></i></div>
                    <div><p class="text-[10px] uppercase font-bold text-slate-500">Baby Gear</p><p class="text-sm font-semibold text-slate-800">${escapeHtml(data.logistics.strollerOrCarrier)}</p></div>
                </div>
                <div class="flex items-start gap-3">
                    <div class="bg-emerald-100 text-emerald-600 w-8 h-8 rounded-lg shrink-0 flex items-center justify-center mt-0.5">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" class="w-4 h-4 fill-current"><path d="M224 0C135.6 0 64 71.6 64 160V192H48C21.5 192 0 213.5 0 240V368C0 394.5 21.5 416 48 416H64V448C64 483.3 92.7 512 128 512H320C355.3 512 384 483.3 384 448V416H400C426.5 416 448 394.5 448 368V240C448 213.5 426.5 192 400 192H384V160C384 71.6 312.4 0 224 0zM128 160C128 107 171 64 224 64C277 64 320 107 320 160V192H128V160zM160 256H288C296.8 256 304 263.2 304 272V304C304 312.8 296.8 320 288 320H160C151.2 320 144 312.8 144 304V272C144 263.2 151.2 256 160 256z"/></svg>
                    </div>
                    <div class="w-full">
                        <div class="flex justify-between items-center mb-1">
                            <p class="text-[10px] uppercase font-bold text-slate-500">Situational Gear Checklist</p>
                            <span data-checklist-hint class="text-[9px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.5 rounded"></span>
                        </div>
                        <div class="flex flex-col gap-1.5 mt-1 w-full">
                            ${data.logistics.packingList.map((item, index) => {
                                const itemKey = `${checklistPrefix}_${index}`;
                                return `
                                <button data-itemkey="${itemKey}" onclick="toggleChecklistItem('${itemKey}')" class="text-left w-full bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 text-xs sm:text-sm font-bold px-3 py-2 rounded-lg shadow-sm transition-all flex items-center justify-between group">
                                    <span>${escapeHtml(item)}</span>
                                    <div class="check-icon-container w-5 h-5 rounded-full border-2 border-emerald-400 group-hover:bg-emerald-100 flex items-center justify-center transition-colors"></div>
                                </button>
                                `;
                            }).join('')}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function renderPlanImages(data, { readImage, htmlLink, compact = false }) {
    const images = (data.wikiTopics || []).map(readImage).filter(url => url && url !== 'null');
    if (!images.length) return '';
    const height = compact ? 'h-48' : 'h-64';
    const countLabel = compact ? '' : ` (${images.length})`;
    return `
                    <div class="relative w-full rounded-2xl overflow-hidden shadow-md border border-slate-200 bg-slate-200 mb-5">
                        <div class="flex overflow-x-auto snap-x snap-mandatory no-scrollbar w-full ${height}">
                            ${images.map(img => `<div class="min-w-full ${height} snap-center relative"><img src="${htmlLink(img)}" class="w-full h-full object-cover" loading="lazy"></div>`).join('')}
                        </div>
                        ${images.length > 1 ? `<div class="absolute bottom-3 right-3 glass-badge text-white text-[10px] px-2.5 py-1 rounded-full font-bold shadow-sm"><i class="fa-solid fa-arrows-left-right"></i> SWIPE${countLabel}</div>` : ''}
                    </div>
                `;
}
