const gfTranslations = {
    'EN': { title: 'Strict Celiac Disease', message: 'I have Celiac Disease. I cannot eat any foods containing gluten (wheat, rye, barley, or oats). Even a crumb or cross-contamination from shared fryers, cutting boards, or utensils will make me severely ill. Are you able to safely accommodate this?' },
    'NL': { title: 'Strikte Coeliakie', message: 'Ik heb coeliakie. Ik mag absoluut geen voedsel eten dat gluten bevat (tarwe, rogge, gerst of haver). Zelfs een kruimel of kruisbesmetting door gedeelde friteuses, snijplanken of keukengerei maakt me ernstig ziek. Kunt u hier veilig rekening mee houden?' },
    'DE': { title: 'Strenge Zöliakie', message: 'Ich habe Zöliakie. Ich darf keine Lebensmittel essen, die Gluten (Weizen, Roggen, Gerste oder Hafer) enthalten. Selbst ein Krümel oder eine Kreuzkontamination durch gemeinsam genutzte Fritteusen, Schneidebretter oder Utensilien macht mich schwer krank. Können Sie das sicher berücksichtigen?' }
};

function setGfLang(lang) {
    document.querySelectorAll('.gf-lang-tab').forEach(tab => {
        tab.className = 'gf-lang-tab flex-1 min-w-[80px] py-3 text-xs font-bold transition-colors text-purple-200 hover:bg-purple-700 snap-center';
    });
    const activeTab = document.getElementById(`gf-tab-${lang}`);
    if(activeTab) activeTab.className = 'gf-lang-tab flex-1 min-w-[80px] py-3 text-xs font-black transition-colors bg-white text-purple-700 shadow-sm snap-center rounded-t-lg';

    const content = document.getElementById('gf-card-content');
    const data = gfTranslations[lang];

    content.innerHTML = `
        <h4 class="text-2xl font-black text-slate-800 mb-4 border-b-2 border-purple-200 pb-4">${escapeHtml(data.title)}</h4>
        <p class="text-lg font-bold text-slate-700 leading-relaxed text-left">${data.message}</p>
        <div class="mt-8 flex justify-center gap-3">
            <div class="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center shadow-inner border border-red-200"><i class="fa-solid fa-wheat-awn text-red-500 text-xl line-through decoration-red-600 decoration-2"></i></div>
            <div class="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center shadow-inner border border-red-200"><i class="fa-solid fa-bread-slice text-red-500 text-xl line-through decoration-red-600 decoration-2"></i></div>
        </div>
    `;
}
