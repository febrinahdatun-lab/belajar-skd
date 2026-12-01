"use strict";
(() => {
  const BANK = window.SKD_BANK;
  const BY_ID = new Map(BANK.map(q => [q.id, q]));
  const SECTIONS = ["TWK", "TIU", "TKP"];
  const CONFIG = {
    TWK: { name: "Tes Wawasan Kebangsaan", count: 30, max: 150, threshold: 65, description: "Pahami nilai kebangsaan, bukan sekadar menghafal pasal." },
    TIU: { name: "Tes Intelegensia Umum", count: 35, max: 175, threshold: 80, description: "Latih pola berpikir verbal, angka, dan gambar selangkah demi selangkah." },
    TKP: { name: "Tes Karakteristik Pribadi", count: 45, max: 225, threshold: 166, description: "Belajar memilih tindakan ASN yang efektif, etis, dan berorientasi pelayanan." }
  };
  const KEY = "ruang-skd-v1";
  const main = document.querySelector("#main");
  const warning = document.querySelector("#storage-warning");
  const examNotice = document.querySelector("#exam-notice");
  const dialog = document.querySelector("#confirm-dialog");
  const esc = value => String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const letters = "ABCDE";
  const date = value => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(value);
  const tag = section => `<span class="tag ${section.toLowerCase()}">${section}</span>`;
  const emptyState = () => ({ version: 1, active: null, history: [], read: [] });
  let modalAction = null;
  let state;
  let examPageOpen = false;

  function showStorageError(message) {
    warning.hidden = false;
    warning.textContent = message;
  }
  function validAttempt(attempt, finished) {
    if (!attempt || typeof attempt !== "object" || typeof attempt.id !== "string" ||
      !["practice", "exam"].includes(attempt.mode) || !Array.isArray(attempt.ids) ||
      !attempt.ids.length || attempt.ids.length > 110 || new Set(attempt.ids).size !== attempt.ids.length ||
      attempt.ids.some(id => !BY_ID.has(id)) || !Number.isFinite(attempt.startedAt) ||
      !Number.isInteger(attempt.current) || attempt.current < 0 || attempt.current >= attempt.ids.length ||
      !attempt.answers || typeof attempt.answers !== "object" || Array.isArray(attempt.answers) ||
      !Array.isArray(attempt.flags) || !Array.isArray(attempt.checked) ||
      [...attempt.flags, ...attempt.checked].some(id => !attempt.ids.includes(id)) ||
      Object.entries(attempt.answers).some(([id, choice]) => !attempt.ids.includes(id) || !Number.isInteger(choice) || choice < 0 || choice > 4)) return false;
    if (attempt.mode === "exam" && (!Number.isFinite(attempt.endAt) ||
      attempt.endAt !== attempt.startedAt + 100 * 60 * 1000 ||
      SECTIONS.some(s => attempt.ids.filter(id => BY_ID.get(id).section === s).length !== CONFIG[s].count))) return false;
    if (attempt.monitor !== undefined && (attempt.mode !== "exam" || !attempt.monitor ||
      !Number.isSafeInteger(attempt.monitor.tabChanges) || attempt.monitor.tabChanges < 0 ||
      !Number.isSafeInteger(attempt.monitor.siteChanges) || attempt.monitor.siteChanges < 0)) return false;
    return !finished || (Number.isFinite(attempt.finishedAt) && attempt.finishedAt >= attempt.startedAt);
  }
  function load() {
    try {
      const saved = localStorage.getItem(KEY);
      if (!saved) return emptyState();
      const parsed = JSON.parse(saved);
      if (parsed.version !== 1 || !Array.isArray(parsed.history) || parsed.history.length > 20 ||
        parsed.history.some(a => !validAttempt(a, true)) ||
        (parsed.active !== null && !validAttempt(parsed.active, false)) ||
        !Array.isArray(parsed.read) || parsed.read.some(id => typeof id !== "string")) {
        throw new Error("Struktur data tersimpan tidak cocok dengan versi aplikasi.");
      }
      return parsed;
    } catch (error) {
      showStorageError(`Data lokal tidak dapat dimuat: ${error.message} Sesi ini dimulai tanpa riwayat lama. Jangan mengandalkan penyimpanan sebelum masalah selesai.`);
      return emptyState();
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (error) {
      showStorageError(`Progres tidak dapat disimpan di browser ini: ${error.message} Anda masih bisa belajar, tetapi jawaban dapat hilang jika halaman ditutup.`);
    }
  }

  const LESSONS = [
    { id: "twk-nasionalisme", section: "TWK", title: "Nasionalisme: kepentingan bersama tanpa merendahkan yang lain", body: `<p>Nasionalisme berarti mewujudkan kepentingan nasional dengan tetap menjaga identitas bangsa. Soal situasional sering menguji apakah Anda mengutamakan kepentingan publik di atas suku, asal daerah, atau kedekatan pribadi.</p><ul><li>Persatuan bukan penyeragaman: hormati budaya dan keyakinan yang berbeda.</li><li>Pelayanan publik tidak membedakan asal daerah atau kelompok.</li><li>Cinta tanah air dapat diwujudkan melalui mutu kerja, kontribusi, dan dukungan rasional pada kemampuan bangsa.</li></ul><div class="example"><b>Contoh nalar</b><p>Proyek nasional tidak otomatis dibagi sama rata. Pilihan yang menilai kebutuhan warga dengan data lebih adil daripada mengutamakan daerah asal.</p></div><p><b>Jebakan:</b> pilihan yang terdengar patriotik tetapi menghina bangsa lain, menolak semua pengaruh luar, atau membenarkan diskriminasi.</p>` },
    { id: "twk-integritas", section: "TWK", title: "Integritas: jujur, konsisten, dan dapat dipertanggungjawabkan", body: `<p>Integritas adalah keselarasan prinsip, ucapan, dan tindakan. Pertahankan kebenaran meskipun ada tekanan atau keuntungan pribadi.</p><ul><li>Laporkan dan koreksi kesalahan; jangan menunggu ketahuan.</li><li>Ungkap potensi konflik kepentingan.</li><li>Tolak imbalan yang memengaruhi layanan dan ikuti mekanisme resmi.</li><li>Perintah atasan tidak membenarkan pemalsuan.</li></ul><div class="example"><b>Contoh</b><p>Kelebihan uang perjalanan dinas: laporkan selisih dan kembalikan lewat prosedur tercatat. Menyumbangkannya sendiri tidak menyelesaikan kewajiban pengembalian.</p></div>` },
    { id: "twk-bela", section: "TWK", title: "Bela negara: kontribusi sesuai peran dan kompetensi", body: `<p>Bela negara tidak hanya kegiatan militer. Kesadaran berbangsa, kecintaan pada tanah air, kesetiaan pada Pancasila, dan kontribusi bertanggung jawab dapat dilakukan melalui profesi.</p><ul><li>Pasal 27 ayat (3): hak dan kewajiban ikut serta dalam upaya pembelaan negara.</li><li>Contoh nonmiliter: kesiapsiagaan bencana, pelayanan profesional, menjaga sistem dan data sesuai kewenangan.</li><li>Verifikasi informasi; jangan memperluas hoaks atau provokasi.</li></ul><p><b>Jebakan:</b> tindakan nekat di luar kompetensi, persekusi, dan membagikan data pribadi atas nama membela negara.</p>` },
    { id: "twk-pilar", section: "TWK", title: "Pilar negara: Pancasila, UUD 1945, NKRI, Bhinneka Tunggal Ika", body: `<ul><li><b>Pancasila:</b> pahami nilai setiap sila dan penerapannya. Rumusannya terdapat dalam Pembukaan UUD NRI Tahun 1945 alinea keempat.</li><li><b>UUD 1945:</b> konstitusi dan landasan penyelenggaraan negara. Pasal 1 ayat (1): negara kesatuan berbentuk republik; ayat (2): kedaulatan di tangan rakyat dan dilaksanakan menurut UUD; ayat (3): negara hukum.</li><li><b>NKRI:</b> persatuan wilayah dan bangsa dalam negara kesatuan.</li><li><b>Bhinneka Tunggal Ika:</b> persatuan dalam keberagaman.</li></ul><div class="example"><b>Peta penerapan sila</b><p>1: penghormatan beragama. 2: martabat dan kemanusiaan. 3: persatuan. 4: musyawarah yang bijaksana. 5: keadilan sosial. Satu tindakan dapat mencerminkan beberapa sila; perhatikan fokus pertanyaan.</p></div>` },
    { id: "twk-bahasa", section: "TWK", title: "Bahasa negara: kalimat efektif dan pemahaman bacaan", body: `<ul><li><b>Kalimat efektif:</b> subjek dan predikat jelas, hemat kata, makna tidak rancu.</li><li><b>Kata depan:</b> di kantor, ke ruang rapat. <b>Awalan:</b> ditulis, diperiksa.</li><li><b>Bentuk baku:</b> risiko, izin, aktivitas, praktik, analisis.</li><li><b>Simpulan:</b> harus didukung isi teks. Waspadai kata semua, selalu, pasti jika teks hanya menyebut sebagian.</li></ul><div class="example"><p>Kurang efektif: \"Para peserta-peserta diminta untuk agar hadir.\"<br>Efektif: \"Peserta diminta hadir.\"</p></div><p>Bahasa Indonesia yang baik sesuai konteks; yang benar sesuai kaidah. Latih membaca inti paragraf tanpa menambah asumsi.</p>` },
    { id: "tiu-verbal", section: "TIU", title: "Verbal: analogi, silogisme, dan analitis", body: `<p><b>Analogi:</b> temukan hubungan, lalu pertahankan arah dan tingkat kekhususannya. Termometer : suhu = neraca : massa (alat ukur : besaran).</p><p><b>Silogisme:</b> gunakan premis yang diberikan, bukan pengetahuan tambahan.</p><ul><li>Semua A adalah B bukan berarti semua B adalah A.</li><li>Jika P maka Q; P benar → Q benar (modus ponens).</li><li>Jika P maka Q; Q salah → P salah (modus tollens).</li><li>Jika P maka Q; Q benar → P belum tentu benar.</li></ul><div class="example"><p>Jika berkas lengkap maka diverifikasi. Berkas diverifikasi. <b>Tidak boleh langsung disimpulkan lengkap</b>, karena premis tidak menutup kemungkinan alasan verifikasi lain.</p></div><p><b>Analitis:</b> tulis kendala sebagai urutan atau tabel sederhana. Kerjakan syarat paling membatasi dahulu, lalu uji semua syarat, bukan hanya satu.</p>` },
    { id: "tiu-numerik", section: "TIU", title: "Numerik: operasi, pecahan, dan persentase", body: `<ul><li>Urutan operasi: kurung → kali/bagi → tambah/kurang; untuk tingkat sama kerjakan dari kiri.</li><li>Pecahan: samakan penyebut untuk penjumlahan.</li><li>Persentase: p% dari x = p/100 × x.</li><li>Naik lalu turun persentase yang sama tidak kembali ke nilai awal.</li></ul><div class="example"><p>Harga 200.000 naik 10%, lalu turun 10%:<br><span class="formula">200.000 × 1,10 × 0,90 = 198.000</span></p></div><p><b>Latihan mental:</b> 25% = 1/4; 12,5% = 1/8; 20% = 1/5. Tulis satuan agar tidak salah antara menit, jam, cm, dan km.</p>` },
    { id: "tiu-deret", section: "TIU", title: "Deret dan perbandingan: cari struktur sebelum menghitung", body: `<ul><li>Cek selisih, rasio, selisih bertingkat, dan pola ganjil-genap.</li><li>Uji pola pada seluruh suku yang tersedia.</li><li>Perbandingan senilai: lebih banyak barang, lebih besar biaya satuan tetap.</li><li>Berbalik nilai: lebih banyak pekerja produktivitas sama, waktu lebih singkat untuk beban tetap.</li></ul><div class="example"><p>3, 7, 13, 21, 31: selisih 4, 6, 8, 10. Berikutnya +12 → <b>43</b>.<br>6 pekerja × 12 hari = 72 orang-hari. Jika 9 pekerja, waktu = 72/9 = <b>8 hari</b>.</p></div><p><b>Jebakan:</b> menggunakan perbandingan senilai untuk soal pekerja-waktu tanpa mengecek apakah beban kerja tetap.</p>` },
    { id: "tiu-cerita", section: "TIU", title: "Soal cerita: ubah bahasa menjadi model", body: `<ol><li>Tandai yang diketahui dan yang ditanya.</li><li>Definisikan variabel beserta satuannya.</li><li>Pilih hubungan yang sesuai, hitung, lalu cek kewajaran.</li></ol><ul class="formula"><li>Rata-rata = total nilai / banyak data</li><li>Waktu = jarak / kecepatan</li><li>Laju bersama = 1/waktu A + 1/waktu B</li><li>Harga jual = harga beli × (1 + persentase untung)</li></ul><div class="example"><p>Mesin A: 6 jam/pekerjaan, B: 3 jam/pekerjaan.<br>Laju bersama = 1/6 + 1/3 = 1/2 pekerjaan/jam.<br>Waktu = 1 ÷ 1/2 = <b>2 jam</b>, bukan rata-rata 4,5 jam.</p></div>` },
    { id: "tiu-figural", section: "TIU", title: "Figural: analogi gambar, ketidaksamaan, dan serial", body: `<p>Periksa atribut satu per satu: <b>jumlah, bentuk, arah, posisi, ukuran, dan arsiran</b>.</p><ul><li><b>Analogi:</b> perubahan A → B diterapkan pada C.</li><li><b>Ketidaksamaan:</b> cari satu aturan yang dimiliki empat pilihan tetapi tidak dimiliki satu lainnya.</li><li><b>Serial:</b> cari transformasi berulang antarbingkai.</li><li>Bedakan rotasi (diputar) dari refleksi (dicerminkan).</li></ul><div class="example"><p>Panah atas → kanan → bawah → ...<br>Setiap langkah rotasi 90° searah jarum jam, sehingga berikutnya <b>kiri</b>.</p></div><p>Bank latihan ini memuat gambar vektor sederhana. Bentuk gambar dan tingkat kerumitan ujian nyata dapat berbeda.</p>` },
    { id: "tkp-pelayanan", section: "TKP", title: "Pelayanan publik dan sosial budaya", body: `<p>Utamakan layanan yang <b>adil, jelas, aksesibel, dan tuntas</b>. Tanyakan kebutuhan pengguna tanpa stereotip.</p><ul><li>Dengarkan keluhan; klarifikasi fakta; jelaskan langkah yang sah.</li><li>Berikan akomodasi yang layak, bukan favoritisme.</li><li>Jangan menjanjikan sesuatu di luar kewenangan.</li><li>Hormati budaya, keyakinan, dan kondisi pengguna layanan.</li></ul><div class="example"><p>Warga kesulitan aplikasi: bukan sekadar \"baca panduan\", tetapi bantu atau arahkan ke pendampingan yang tersedia, pastikan dipahami, dan jaga antrean tetap tertib.</p></div><p><b>Jebakan:</b> niat membantu dengan melanggar prosedur atau memprioritaskan kenalan.</p>` },
    { id: "tkp-kerja", section: "TKP", title: "Jejaring kerja dan profesionalisme", body: `<ul><li>Koordinasikan tujuan, peran, tenggat, dan tindak lanjut.</li><li>Bantu rekan tanpa mengambil alih diam-diam atau meninggalkan kewajiban utama.</li><li>Jika kapasitas terbatas, klarifikasi prioritas sejak awal.</li><li>Terima kritik berbasis data; perbaiki dan cegah pengulangan.</li><li>Keakuratan laporan lebih penting daripada terlihat berhasil.</li></ul><div class="example"><p>Tugas bertabrakan: petakan dampak dan tenggat → bicarakan prioritas → sepakati rencana realistis → beri pembaruan. Bukan berjanji semuanya selesai tanpa dasar.</p></div><p>Opsi paling panjang tidak otomatis paling baik. Perhatikan kewenangan, efektivitas, etika, dan keberlanjutan solusinya.</p>` },
    { id: "tkp-tik", section: "TKP", title: "Teknologi informasi: adaptif tanpa mengorbankan keamanan", body: `<ul><li>Jangan berbagi kata sandi atau akun pribadi.</li><li>Gunakan data sesuai kewenangan dan kebutuhan minimum.</li><li>Phishing: jangan klik; verifikasi lewat kanal resmi; laporkan.</li><li>Uji otomatisasi pada salinan dan validasi hasil.</li><li>Jangan unggah dokumen rahasia ke AI atau penyimpanan publik tanpa dasar dan persetujuan yang sah.</li></ul><div class="example"><p>Lampiran salah kirim: lapor segera melalui prosedur insiden dan lakukan mitigasi yang tersedia. Menghapus surel di kotak terkirim tidak menghapus salinan penerima.</p></div><p>Keahlian komputer membantu memahami konteks, tetapi TKP menilai keputusan perilaku, bukan hanya kemampuan teknis.</p>` },
    { id: "tkp-antiradikal", section: "TKP", title: "Antiradikalisme: toleransi, bukti, dan penolakan kekerasan", body: `<p>Bedakan <b>perbedaan pendapat atau kritik damai</b> dari <b>ajakan kebencian, ancaman, atau kekerasan</b>.</p><ul><li>Jangan memberi label berdasarkan pakaian, agama, atau suku.</li><li>Jangan meneruskan provokasi atau menyebarkan data pribadi.</li><li>Tangani ancaman lewat kanal yang tepat sesuai urgensi.</li><li>Jaga ruang kerja saling menghormati; lakukan deeskalasi.</li></ul><div class="example"><p>Pesan berisi kritik dan ancaman: substansi keluhan dapat disalurkan secara resmi, sedangkan ajakan kekerasan perlu ditolak dan dilaporkan. Tidak perlu menolak semua kritik.</p></div>` }
  ];

  function referenceNotice() {
    return `<aside class="notice"><b>Acuan latihan: CPNS 2024, kebutuhan umum.</b> Format 110 soal / 100 menit dan ambang TWK 65, TIU 80, TKP 166 mengikuti KepmenPANRB No. 321 Tahun 2024. <b>Bukan konfirmasi aturan CPNS 2026.</b> Selalu ikuti ketentuan tahun dan kategori Anda. <a href="#sumber">Lihat sumber & batasan</a>.</aside>`;
  }
  function subjectCards() {
    return SECTIONS.map(s => `<article class="card subject-card">${tag(s)}<h3>${CONFIG[s].name}</h3><p>${CONFIG[s].description}</p><p class="tiny">${CONFIG[s].count} soal latihan · Nilai maksimum ${CONFIG[s].max}</p><a class="text-button" href="#materi/${s}">Pelajari ${s} →</a></article>`).join("");
  }
  function home() {
    const finished = state.history.length;
    main.innerHTML = `<section class="hero"><div><p class="eyebrow">Persiapan CPNS / Mulai dari sini</p><h1>Bukan cuma hafal.<br><span class="accent">Pahami. Latih. Siap.</span></h1><p class="lead">Kenali pola soal SKD, pelajari cara berpikirnya, lalu rasakan latihan ujian dengan timer. Satu langkah kecil untuk kesiapan yang lebih besar.</p><div class="actions"><a class="button" href="#materi">Mulai belajar <span aria-hidden="true">→</span></a><a class="button secondary" href="#simulasi">Coba simulasi CAT</a></div><p class="small muted" style="margin-top:19px">Tanpa daftar. Tanpa internet setelah file tersedia. Progres tersimpan di browser ini.</p></div><aside class="hero-art" aria-label="Ringkasan simulasi"><div class="mini-label"><span>KENALI MEDAN LATIHANMU</span><span>01 / SKD</span></div><div class="test-stack">${SECTIONS.map(s => `<div class="test-row">${tag(s)}<div><strong>${s === "TWK" ? "Wawasan kebangsaan" : s === "TIU" ? "Nalar & pemecahan masalah" : "Sikap & pengambilan keputusan"}</strong><small>${s === "TKP" ? "Bobot latihan 1–5 per opsi" : "Benar +5 · Salah/kosong 0"}</small></div><span class="number">${CONFIG[s].count}</span></div>`).join("")}</div><div class="hero-stats"><span><strong>110 soal</strong>Bank latihan orisinal</span><span><strong>100 menit</strong>Simulasi penuh</span><span><strong>550</strong>Skor maksimum</span></div></aside></section>
      ${referenceNotice()}
      ${state.active ? `<div class="notice warning"><b>Ada ${state.active.mode === "exam" ? "simulasi" : "latihan"} yang belum selesai.</b> ${state.active.mode === "exam" ? "Timer tetap berjalan meskipun Anda pindah halaman atau menutup browser." : "Jawaban terakhir Anda disimpan."} <a href="#kerjakan">Lanjutkan sesi →</a></div>` : ""}
      <section><div class="section-head"><div><p class="eyebrow">Tiga bagian, satu tujuan</p><h2>Belajar dengan arah yang jelas.</h2></div><span class="small muted">${state.read.length}/${LESSONS.length} materi ditandai dibaca</span></div><div class="grid three">${subjectCards()}</div></section>
      <section><div class="section-head"><div><p class="eyebrow">Cara memakai ruang ini</p><h2>Dari kenal pola sampai terbiasa.</h2></div></div><div class="roadmap"><div><span class="dot">1</span><b>Baca satu materi</b><p>Mulai dari konsep dan contoh. Tidak perlu menguasai semuanya sekaligus.</p></div><div><span class="dot">2</span><b>Latihan terarah</b><p>Pilih bagian dan topik. Buka pembahasan setelah menjawab.</p></div><div><span class="dot">3</span><b>Coba 100 menit</b><p>Latih alokasi waktu, navigasi soal, dan keputusan melewati soal sulit.</p></div><div><span class="dot">4</span><b>Evaluasi kesalahan</b><p>Lihat skor per bagian dan topik yang perlu diulang, bukan hanya total.</p></div></div></section>
      <div class="section-head"><h2>Jejak belajar Anda</h2><a href="#riwayat">Lihat hasil →</a></div><div class="grid three"><div class="card"><p class="card-number">MATERI DIBACA</p><h2>${state.read.length} <span class="muted small">/ ${LESSONS.length} materi</span></h2></div><div class="card"><p class="card-number">SESI SELESAI TERSIMPAN</p><h2>${finished} <span class="muted small">sesi terakhir (maks. 20)</span></h2></div><div class="card"><p class="card-number">TARGET HARI INI</p><h3>1 materi + 10 soal</h3><p class="small muted">Konsisten dahulu. Kecepatan menyusul pemahaman.</p></div></div>`;
  }

  function materials(section = "ALL") {
    main.innerHTML = `<p class="eyebrow">Ruang baca</p><h1>Konsepnya dulu.<br>Baru kejar kecepatannya.</h1><p class="lead">Buka materi, pahami contoh, lalu coba latihan. Materi ringkas ini adalah titik awal, bukan pengganti seluruh referensi SKD.</p><div class="toolbar"><div class="field"><label for="lesson-section">Bagian</label><select id="lesson-section"><option value="ALL">Semua bagian</option>${SECTIONS.map(s => `<option ${s === section ? "selected" : ""}>${s}</option>`).join("")}</select></div><div class="field grow"><label for="lesson-search">Cari materi</label><input id="lesson-search" type="search" placeholder="Misalnya: silogisme, persentase, pelayanan"></div></div><p id="lesson-count" class="small muted" role="status"></p><div id="lessons" class="lesson-list"></div>`;
    renderLessons();
  }
  function renderLessons() {
    const section = document.querySelector("#lesson-section").value;
    const query = document.querySelector("#lesson-search").value.toLocaleLowerCase("id-ID").trim();
    const list = LESSONS.filter(l => (section === "ALL" || l.section === section) && `${l.title} ${l.body.replace(/<[^>]*>/g, " ")}`.toLocaleLowerCase("id-ID").includes(query));
    document.querySelector("#lesson-count").textContent = `${list.length} materi ditemukan. ${state.read.length} materi ditandai sudah dibaca.`;
    document.querySelector("#lessons").innerHTML = list.length ? list.map(l => `<details class="lesson"><summary>${tag(l.section)}<span>${l.title}${state.read.includes(l.id) ? ' <span class="pill">Sudah dibaca</span>' : ""}</span></summary><div class="lesson-content">${l.body}<div class="actions"><button class="button compact secondary" data-action="read" data-id="${l.id}" aria-pressed="${state.read.includes(l.id)}">${state.read.includes(l.id) ? "Batalkan tanda dibaca" : "Tandai sudah dibaca"}</button><a class="button compact" href="#latihan/${l.section}">Latihan ${l.section} →</a></div></div></details>`).join("") : `<div class="empty">Materi tidak ditemukan. Coba kata kunci lain.</div>`;
  }

  function setup(mode, preferredSection = "ALL") {
    const exam = mode === "exam";
    main.innerHTML = `<p class="eyebrow">${exam ? "Rasakan ritme ujian" : "Belajar dari setiap jawaban"}</p><h1>${exam ? "Simulasi CAT.<br>Fokus, satu soal tiap waktu." : "Latihan terarah.<br>Tanpa tekanan timer."}</h1><p class="lead">${exam ? "110 soal dalam 100 menit: 30 TWK, 35 TIU, 45 TKP. Timer terus berjalan saat Anda pindah menu atau menutup halaman. Pembahasan dibuka setelah selesai." : "Pilih topik, jawab soal, lalu buka pembahasannya. Salah adalah petunjuk bagian mana yang perlu dipelajari lagi."}</p>${referenceNotice()}
      <div class="grid two"><section class="card"><h2>${exam ? "Sebelum mulai" : "Atur sesi belajar"}</h2>${exam ? `<ul class="checklist"><li>Siapkan kertas kosong untuk perhitungan TIU.</li><li>Untuk merasakan ujian, hindari kalkulator dan membuka materi.</li><li>Jawaban langsung tersimpan; Anda boleh berpindah nomor dan mengubahnya sebelum selesai.</li><li>Tandai soal ragu-ragu dan kembali sebelum waktu habis.</li><li>Waktu habis: jawaban dikumpulkan otomatis.</li></ul><div class="notice"><b>Pengingat pengawasan mandiri.</b> Selama simulasi, aplikasi mencatat saat browser melaporkan tab menjadi tidak terlihat dan saat Anda berpindah dari soal ke menu lain di website. Anda dapat memilih layar penuh setelah tes dimulai. Tidak ada kamera, mikrofon, rekaman, pengiriman data, atau pengawas sungguhan. Pencatatan tidak sempurna dan bukan bukti kecurangan.</div><button class="button" data-action="start" data-mode="exam">Mulai simulasi 100 menit →</button>` : `<div class="toolbar"><div class="field grow"><label for="practice-section">Bagian soal</label><select id="practice-section"><option value="ALL">Campuran TWK + TIU + TKP</option>${SECTIONS.map(s => `<option ${preferredSection === s ? "selected" : ""}>${s}</option>`).join("")}</select></div><div class="field grow"><label for="practice-topic">Topik</label><select id="practice-topic"></select></div></div><div class="toolbar"><div class="field grow"><label for="practice-count">Jumlah soal</label><select id="practice-count"><option value="10">10 soal</option><option value="20">20 soal</option><option value="ALL">Semua soal terpilih</option></select></div></div><p id="pool-count" class="small muted" role="status"></p><button class="button" data-action="start" data-mode="practice">Mulai latihan →</button>`}</section><aside class="card"><p class="eyebrow">Penting untuk dipahami</p><h2>Latihan, bukan prediksi kelulusan.</h2><p class="muted small">Semua soal ditulis orisinal untuk belajar berdasarkan cakupan TWK, TIU, dan TKP. Tidak ada klaim soal ini akan keluar di ujian.</p><p class="muted small"><b>Bank tersedia satu paket berisi 110 soal.</b> Sesi mengacak urutannya, bukan membuat soal baru. Mengulang akan membantu pemahaman, tetapi skor bisa naik karena hafalan.</p><p class="muted small"><b>Khusus TKP:</b> bobot opsi dan pembahasannya adalah penilaian pedagogis latihan ini, bukan kunci resmi BKN. Ujian nyata dapat memiliki konteks lebih rumit.</p><p class="muted small">Melewati ambang latihan tidak otomatis lolos seleksi: pemeringkatan, kuota, dan ketentuan resmi tetap menentukan.</p>${state.active ? `<div class="notice warning">Sesi sebelumnya masih aktif. <a href="#kerjakan">Lanjutkan sesi tersebut</a>. Memulai yang baru akan meminta konfirmasi penggantian.</div>` : ""}</aside></div>`;
    if (!exam) updateTopics();
  }
  function updateTopics() {
    const section = document.querySelector("#practice-section").value;
    const topics = [...new Set(BANK.filter(q => section === "ALL" || q.section === section).map(q => q.topic))];
    document.querySelector("#practice-topic").innerHTML = `<option value="ALL">Semua topik</option>${topics.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join("")}`;
    updatePool();
  }
  function selectedPool() {
    const section = document.querySelector("#practice-section").value;
    const topic = document.querySelector("#practice-topic").value;
    return BANK.filter(q => (section === "ALL" || q.section === section) && (topic === "ALL" || q.topic === topic));
  }
  function updatePool() {
    const available = selectedPool().length;
    const count = document.querySelector("#practice-count").value;
    document.querySelector("#pool-count").textContent = `${available} soal tersedia. Sesi ini: ${count === "ALL" ? available : Math.min(Number(count), available)} soal. Urutan soal diacak.`;
  }
  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function ask(title, message, action, confirmText = "Ya, lanjutkan") {
    modalAction = action;
    document.querySelector("#dialog-title").textContent = title;
    document.querySelector("#dialog-message").textContent = message;
    document.querySelector("#dialog-confirm").textContent = confirmText;
    if (!dialog.open) dialog.showModal();
    document.querySelector("#dialog-cancel").focus();
  }
  function start(mode) {
    const pool = mode === "exam" ? SECTIONS.flatMap(s => shuffle(BANK.filter(q => q.section === s))) : shuffle(selectedPool());
    const countInput = document.querySelector("#practice-count")?.value;
    const selected = mode === "exam" || countInput === "ALL" ? pool : pool.slice(0, Number(countInput));
    const begin = () => {
      const now = Date.now();
      state.active = { id: `${now}-${Math.random().toString(36).slice(2, 10)}`, mode, ids: selected.map(q => q.id), answers: {}, flags: [], checked: [], current: 0, startedAt: now, endAt: mode === "exam" ? now + 100 * 60 * 1000 : null };
      if (mode === "exam") state.active.monitor = { tabChanges: 0, siteChanges: 0 };
      examPageOpen = false;
      examNotice.hidden = true;
      save();
      if (location.hash === "#kerjakan") render();
      else location.hash = "kerjakan";
    };
    if (state.active) ask("Ganti sesi yang sedang berjalan?", "Jawaban sesi aktif akan dibuang dan tidak masuk riwayat. Sesi yang sudah selesai tetap disimpan.", begin, "Ganti dan mulai");
    else begin();
  }

  function figureSVG(token) {
    const shapes = {
      triangle: '<polygon points="30,9 52,49 8,49"/>',
      square: '<rect x="12" y="12" width="36" height="36"/>',
      pentagon: '<polygon points="30,7 53,24 44,51 16,51 7,24"/>',
      hexagon: '<polygon points="18,9 42,9 54,30 42,51 18,51 6,30"/>',
      circle: '<circle cx="30" cy="30" r="21"/>'
    };
    const arrows = { up: 0, right: 90, down: 180, left: 270 };
    const dots = { "dot-top": [30,18], "dot-right": [42,30], "dot-bottom": [30,42], "dot-left": [18,30], "dot-center": [30,30], "dot-out": [54,30] };
    let shape = shapes[token];
    if (Object.hasOwn(arrows, token)) shape = `<path d="M30 7 L49 28 H37 V52 H23 V28 H11 Z" transform="rotate(${arrows[token]},30,30)"/>`;
    if (Object.hasOwn(dots, token)) shape = `<rect x="11" y="11" width="38" height="38"/><circle cx="${dots[token][0]}" cy="${dots[token][1]}" r="4" fill="currentColor" stroke="none"/>`;
    const labels = { triangle: "Segitiga", square: "Persegi", pentagon: "Segilima", hexagon: "Segienam", circle: "Lingkaran", up: "Panah atas", right: "Panah kanan", down: "Panah bawah", left: "Panah kiri", "dot-top": "Titik di atas dalam bingkai", "dot-right": "Titik di kanan dalam bingkai", "dot-bottom": "Titik di bawah dalam bingkai", "dot-left": "Titik di kiri dalam bingkai", "dot-center": "Titik di tengah bingkai", "dot-out": "Titik di luar bingkai" };
    return `<span class="figure-cell" role="img" aria-label="${labels[token] || "Gambar"}"><svg viewBox="0 0 60 60" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round">${shape || ""}</svg></span>`;
  }
  function questionFigure(question) {
    const fig = question.figure;
    if (!fig || fig.kind === "odd") return "";
    return `<div class="figure-strip" aria-label="${fig.kind === "analogy" ? "Analogi gambar" : "Urutan gambar"}">${fig.items.map((t, i) => `${i ? `<span aria-hidden="true">${fig.kind === "analogy" && i === 2 ? "seperti" : "→"}</span>` : ""}${figureSVG(t)}`).join("")}<span aria-hidden="true">→</span><span class="figure-cell question" aria-label="Gambar yang dicari">?</span></div>`;
  }
  function optionContent(q, i) {
    return q.figure ? `<span class="figure-option">${figureSVG(q.figure.options[i])}<span>${esc(q.options[i])}</span></span>` : `<span>${esc(q.options[i])}</span>`;
  }
  function remainingSeconds(attempt) {
    return Math.max(0, Math.ceil((attempt.endAt - Date.now()) / 1000));
  }
  function clock(seconds) {
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }
  function quiz() {
    const a = state.active;
    if (!a) {
      main.innerHTML = `<div class="empty"><h1>Tidak ada sesi aktif.</h1><p>Mulai dari latihan atau simulasi.</p><a class="button" href="#latihan">Pilih latihan</a></div>`;
      return;
    }
    const q = BY_ID.get(a.ids[a.current]);
    const chosen = a.answers[q.id];
    const checked = a.mode === "practice" && a.checked.includes(q.id);
    const best = q.weights.indexOf(5);
    main.innerHTML = `<div class="quiz-top"><div><p class="eyebrow">${a.mode === "exam" ? "Simulasi penuh · acuan 2024" : "Latihan mandiri · tanpa timer"}</p><h1>${a.mode === "exam" ? "Tenang. Kerjakan satu per satu." : "Pahami alasan di balik jawaban."}</h1></div><div>${a.mode === "exam" ? `<div class="timer-label">SISA WAKTU</div><div id="timer" class="timer" role="timer" aria-label="Sisa waktu simulasi"></div>` : `<a class="small" href="#materi">Buka materi</a>`}</div></div>
      <div class="quiz-layout"><section class="question-card" aria-label="Soal aktif"><div class="question-head"><div>${tag(q.section)} <span class="small muted">${esc(q.topic)}</span></div><p class="small muted">Soal <b>${a.current + 1}</b> dari ${a.ids.length}</p></div><p class="question-text" id="question-text">${esc(q.text)}</p>${questionFigure(q)}
      <fieldset class="options" aria-labelledby="question-text"><legend class="tiny muted">Pilih satu jawaban</legend>${q.options.map((_, i) => `<label class="option ${checked && i === best ? "best" : ""} ${checked && chosen === i && i !== best && q.section !== "TKP" ? "wrong" : ""}"><input type="radio" name="answer" value="${i}" ${chosen === i ? "checked" : ""} ${checked ? "disabled" : ""}><span class="letter">${letters[i]}.</span>${optionContent(q, i)}${checked ? `<span class="option-weight">${q.weights[i]} poin${i === best ? " · terbaik" : ""}</span>` : ""}</label>`).join("")}</fieldset>
      ${a.mode === "practice" && !checked ? `<button class="button" data-action="check" ${chosen === undefined ? "disabled" : ""}>Periksa & baca pembahasan</button><p class="tiny muted">Jawaban dikunci setelah diperiksa. Anda boleh melewati soal yang belum dijawab.</p>` : ""}
      ${checked ? `<div class="feedback" role="status"><h3>${q.section === "TKP" ? `Pilihan Anda: ${q.weights[chosen]}/5 poin. Pilihan terbaik latihan: ${letters[best]}.` : chosen === best ? "Tepat! Anda mendapat 5 poin." : `Belum tepat. Jawaban: ${letters[best]}.`}</h3><p>${esc(q.explanation)}</p>${q.section === "TKP" ? `<p class="tiny muted">Bobot ini dibuat untuk latihan, bukan kunci resmi BKN.</p>` : ""}</div>` : ""}
      <div class="question-nav"><button class="button secondary compact" data-action="move" data-index="${a.current - 1}" ${a.current === 0 ? "disabled" : ""}>← Sebelumnya</button><div class="actions"><button class="button secondary compact" data-action="flag" aria-pressed="${a.flags.includes(q.id)}">${a.flags.includes(q.id) ? "Hapus tanda ragu" : "Tandai ragu"}</button>${a.current < a.ids.length - 1 ? `<button class="button compact" data-action="move" data-index="${a.current + 1}">Berikutnya →</button>` : `<button class="button compact" data-action="finish">Selesaikan sesi</button>`}</div></div></section>
      <aside class="side-card"><h2>Navigasi soal</h2><div class="legend"><span><i class="key done" aria-hidden="true"></i> Terjawab</span><span><i class="key marked" aria-hidden="true"></i> Ragu</span><span><i class="key" aria-hidden="true"></i> Kosong</span></div><div id="question-numbers" class="number-grid"></div><div class="progress-track"><div id="answer-progress" class="progress-fill"></div></div><p class="side-count" id="answer-count" role="status"></p><p class="tiny muted">${a.mode === "exam" ? "Timer tidak berhenti saat Anda meninggalkan halaman. Ambang latihan bukan jaminan lolos seleksi." : "Periksa jawaban untuk melihat pembahasan. Jawaban yang belum diperiksa tetap dihitung saat sesi diselesaikan."}</p>${a.mode === "exam" ? `<div class="notice"><b>Pengingat mandiri</b><p id="monitor-count" class="small">${a.monitor ? `Tab tidak terlihat: ${a.monitor.tabChanges} kali · meninggalkan soal di website: ${a.monitor.siteChanges} kali.` : "Sesi lama: pencatatan pengingat tidak tersedia."}</p><p class="tiny">Bukan pengawasan sungguhan atau bukti kecurangan.</p></div><button class="button secondary compact" data-action="fullscreen">${document.fullscreenElement ? "Keluar layar penuh" : "Gunakan layar penuh"}</button><p id="fullscreen-message" class="tiny muted" role="status"></p>` : ""}<button class="button secondary" data-action="finish">Selesaikan & lihat hasil</button></aside></div>`;
    updateQuizStatus();
    updateTimer();
  }
  function updateQuizStatus() {
    const a = state.active;
    if (!a || !document.querySelector("#question-numbers")) return;
    const answered = Object.keys(a.answers).length;
    document.querySelector("#question-numbers").innerHTML = a.ids.map((id, i) => `<button class="qnum ${a.answers[id] !== undefined ? "answered" : ""} ${a.flags.includes(id) ? "flagged" : ""} ${i === a.current ? "current" : ""}" data-action="move" data-index="${i}" aria-label="Soal ${i + 1}, ${a.answers[id] !== undefined ? "terjawab" : "belum dijawab"}${a.flags.includes(id) ? ", ditandai ragu" : ""}" ${i === a.current ? 'aria-current="step"' : ""}>${i + 1}</button>`).join("");
    document.querySelector("#answer-progress").style.width = `${100 * answered / a.ids.length}%`;
    document.querySelector("#answer-count").textContent = `${answered}/${a.ids.length} terjawab · ${a.ids.length - answered} kosong · ${a.flags.length} ragu`;
    const check = document.querySelector('[data-action="check"]');
    if (check) check.disabled = a.answers[a.ids[a.current]] === undefined;
  }
  function updateTimer() {
    if (state.active?.mode !== "exam") return;
    const seconds = remainingSeconds(state.active);
    const el = document.querySelector("#timer");
    if (el) {
      el.textContent = clock(seconds);
      el.classList.toggle("urgent", seconds <= 300);
    }
  }
  function requestFinish() {
    const a = state.active;
    if (!a) return;
    const unanswered = a.ids.length - Object.keys(a.answers).length;
    ask("Selesaikan sesi ini?", `${unanswered ? `Masih ada ${unanswered} soal kosong (0 poin). ` : "Semua soal sudah terjawab. "}${a.flags.length ? `${a.flags.length} soal ditandai ragu. ` : ""}Setelah dikumpulkan, jawaban tidak dapat diubah.`, () => finish(a.id), "Kumpulkan jawaban");
  }
  function finish(id, timedOut = false) {
    if (!state.active || state.active.id !== id) return;
    const a = { ...state.active, finishedAt: Math.max(state.active.startedAt, timedOut ? state.active.endAt : Date.now()), timedOut };
    state.history.unshift(a);
    state.history = state.history.slice(0, 20);
    state.active = null;
    examPageOpen = false;
    examNotice.hidden = true;
    save();
    if (dialog.open) {
      modalAction = null;
      dialog.close();
    }
    location.hash = `hasil/${a.id}`;
  }
  function scores(a) {
    return Object.fromEntries(SECTIONS.map(s => {
      const qs = a.ids.map(id => BY_ID.get(id)).filter(q => q.section === s);
      return [s, { count: qs.length, answered: qs.filter(q => a.answers[q.id] !== undefined).length, value: qs.reduce((sum, q) => sum + (q.weights[a.answers[q.id]] ?? 0), 0), max: qs.length * 5 }];
    }));
  }
  function result(id) {
    const a = state.history.find(item => item.id === id);
    if (!a) {
      main.innerHTML = `<div class="empty"><h2>Hasil tidak ditemukan.</h2><p>Riwayat menyimpan paling banyak 20 sesi pada browser ini.</p><a href="#riwayat">Kembali ke hasil belajar</a></div>`;
      return;
    }
    const totals = scores(a);
    const total = SECTIONS.reduce((sum, s) => sum + totals[s].value, 0);
    const passed = SECTIONS.every(s => totals[s].value >= CONFIG[s].threshold);
    const duration = Math.max(0, Math.round((a.finishedAt - a.startedAt) / 1000));
    const answered = Object.keys(a.answers).length;
    main.innerHTML = `<p class="eyebrow">Selesai satu langkah. Lanjut bertumbuh.</p><h1>${a.mode === "exam" ? "Hasil simulasi Anda." : "Hasil latihan Anda."}</h1><p class="lead">Skor ${total}/${a.ids.length * 5} · ${answered}/${a.ids.length} soal dijawab · Durasi ${Math.floor(duration / 60)} menit ${duration % 60} detik</p><p class="small muted">${date(a.finishedAt)}${a.timedOut ? " · Dikumpulkan otomatis karena waktu habis." : ""}</p>
      ${a.mode === "exam" ? `<div class="notice ${passed ? "" : "warning"}"><b>${passed ? "Mencapai ketiga ambang acuan latihan 2024." : "Belum mencapai seluruh ambang acuan latihan 2024."}</b> Skor total tidak menggantikan ambang tiap bagian. Ini bukan keputusan kelulusan CPNS 2026 dan tidak memperhitungkan pemeringkatan atau kuota.${a.monitor ? `<br>Pengingat mandiri: tab tidak terlihat ${a.monitor.tabChanges} kali; meninggalkan soal di website ${a.monitor.siteChanges} kali. Catatan ini tidak sempurna dan tidak memengaruhi nilai.` : ""}</div>` : `<div class="notice">Latihan ini tidak dinilai lulus/tidak lulus. Ukuran sesi dan komposisi soal dapat berbeda dari ujian penuh. Gunakan skor untuk melihat penguasaan konsep, bukan membandingkannya langsung dengan ambang resmi.</div>`}
      <div class="grid three">${SECTIONS.filter(s => totals[s].count).map(s => `<article class="card score-card">${tag(s)}<div class="score">${totals[s].value}<small> / ${totals[s].max}</small></div><div class="progress-track"><div class="progress-fill" style="width:${100 * totals[s].value / totals[s].max}%"></div></div><p class="score-note">${totals[s].answered}/${totals[s].count} soal dijawab${a.mode === "exam" ? `<br>Ambang acuan 2024: ${CONFIG[s].threshold} · ${totals[s].value >= CONFIG[s].threshold ? "tercapai" : "belum tercapai"}` : ""}</p></article>`).join("")}</div>
      <div class="actions"><a class="button" href="#latihan">Latihan lagi →</a><a class="button secondary" href="#materi">Ulangi materi</a><a class="button secondary" href="#riwayat">Semua hasil</a></div><section><div class="section-head"><div><h2>Bagian mana yang perlu diulang?</h2><p class="small muted">Rasio poin latihan, bukan persentase prediksi kelulusan. Kosong tetap bernilai nol.</p></div></div><div id="topic-summary" class="grid three">${topicSummary(a)}</div></section>
      <section><div class="section-head"><div><h2>Bedah jawaban, bukan hanya skornya.</h2><p class="small muted">Buka soal untuk melihat semua opsi dan pembahasannya. Bobot TKP bersifat pedagogis.</p></div></div><div class="toolbar"><div class="field"><label for="review-filter">Tampilkan pembahasan</label><select id="review-filter"><option value="ALL">Semua soal</option><option value="IMPROVE">Belum maksimal / kosong</option>${SECTIONS.map(s => `<option>${s}</option>`).join("")}</select></div></div><div id="review-list" data-attempt="${esc(a.id)}"></div></section>`;
    renderReview(a, "ALL");
  }
  function topicSummary(a) {
    const summary = new Map();
    for (const id of a.ids) {
      const q = BY_ID.get(id);
      const key = `${q.section} · ${q.topic}`;
      const item = summary.get(key) || { name: key, score: 0, count: 0 };
      item.score += q.weights[a.answers[id]] ?? 0;
      item.count++;
      summary.set(key, item);
    }
    return [...summary.values()].sort((a, b) => a.score / a.count - b.score / b.count).map(t => `<div class="card"><h3 class="small">${esc(t.name)}</h3><p class="small muted">${t.score}/${t.count * 5} poin · ${t.count} soal</p><div class="progress-track"><div class="progress-fill" style="width:${100 * t.score / (t.count * 5)}%"></div></div></div>`).join("");
  }
  function renderReview(a, filter) {
    const qs = a.ids.map((id, index) => ({ q: BY_ID.get(id), index })).filter(({ q }) => filter === "ALL" || (filter === "IMPROVE" ? (q.weights[a.answers[q.id]] ?? 0) < 5 : q.section === filter));
    document.querySelector("#review-list").innerHTML = qs.length ? qs.map(({ q, index }) => {
      const choice = a.answers[q.id];
      const points = q.weights[choice] ?? 0;
      const best = q.weights.indexOf(5);
      return `<details class="review"><summary><b>${index + 1}. ${q.section}</b> · ${esc(q.topic)} · ${points}/5 poin · ${choice === undefined ? "Kosong" : `Pilihan ${letters[choice]}`}</summary><div class="review-body"><p class="question-text">${esc(q.text)}</p>${questionFigure(q)}${q.options.map((_, i) => `<div class="review-option ${i === best ? "best" : ""} ${choice === i ? "chosen" : ""}">${letters[i]}. ${optionContent(q, i)} <span>— ${q.weights[i]} poin${i === best ? " · terbaik" : ""}${choice === i ? " · jawaban Anda" : ""}</span></div>`).join("")}<p class="review-explanation"><b>Pembahasan:</b> ${esc(q.explanation)}</p></div></details>`;
    }).join("") : `<div class="empty">Tidak ada soal pada filter ini. Semua jawaban yang dipilih sudah bernilai maksimal jika Anda memakai filter “Belum maksimal”.</div>`;
  }
  function history() {
    main.innerHTML = `<p class="eyebrow">Sedikit kemajuan tetap kemajuan</p><h1>Jejak latihan Anda.</h1><p class="lead">Maksimal 20 sesi terakhir disimpan lokal di browser ini, bukan di server. Membuka file di browser lain atau menghapus data situs tidak membawa riwayat ini.</p>${state.active ? `<div class="notice warning">Ada sesi yang belum selesai. <a href="#kerjakan">Lanjutkan sesi →</a></div>` : ""}<div class="history-list">${state.history.length ? state.history.map(a => {
      const total = Object.values(scores(a)).reduce((sum, s) => sum + s.value, 0);
      return `<article class="history-item"><div><h3>${a.mode === "exam" ? "Simulasi CAT · 110 soal" : `Latihan · ${a.ids.length} soal`}</h3><p class="small muted">${date(a.finishedAt)}${a.timedOut ? " · Waktu habis" : ""}</p></div><b>${total}/${a.ids.length * 5}</b><a class="button compact secondary" href="#hasil/${a.id}">Skor & pembahasan</a></article>`;
    }).join("") : `<div class="empty"><h2>Belum ada sesi selesai.</h2><p>Mulai dengan 10 soal. Tidak perlu sempurna untuk mulai.</p><a class="button" href="#latihan">Mulai latihan pertama</a></div>`}</div>${state.history.length ? `<div class="actions"><button class="text-button" data-action="clear-history">Hapus riwayat selesai</button></div>` : ""}`;
  }
  function sources() {
    main.innerHTML = `<p class="eyebrow">Biar jelas dari awal</p><h1>Acuan & cara pakai.</h1><div class="grid two"><section class="card"><h2>Yang resmi dan yang latihan</h2><p><b>Acuan struktur:</b> KepmenPANRB No. 321 Tahun 2024 tentang Nilai Ambang Batas SKD Pengadaan PNS TA 2024.</p><ul><li>30 TWK + 35 TIU + 45 TKP, total 110 soal.</li><li>Durasi standar 100 menit.</li><li>TWK/TIU benar 5, salah atau kosong 0.</li><li>TKP opsi terjawab 1–5, kosong 0.</li><li>Ambang kebutuhan umum 2024: TWK 65, TIU 80, TKP 166.</li></ul><p><b>Ketentuan khusus:</b> regulasi acuan memiliki pengecualian durasi dan/atau ambang bagi kategori tertentu. Aplikasi ini hanya mensimulasikan durasi standar dan menampilkan ambang kebutuhan umum 2024.</p><p><b>Belum dikonfirmasi untuk CPNS 2026:</b> jangan menganggap aturan atau nilai ambang ini otomatis berlaku untuk tahun seleksi Anda. Periksa regulasi dan pengumuman instansi terbaru. Aturan sekolah kedinasan tidak otomatis sama dengan CPNS jalur umum.</p><ul class="links"><li><a href="https://www.bkn.go.id/storage/2024/08/2024kepmenpanrb321-Nilai-Ambang-Batas.pdf" target="_blank" rel="noopener noreferrer">Dokumen acuan di situs BKN (PDF)</a></li><li><a href="https://data-jdih.menpan.go.id/dokumen/2024kepmenpanrb321.pdf" target="_blank" rel="noopener noreferrer">Salinan regulasi di JDIH Kementerian PANRB (PDF)</a></li><li><a href="https://sscasn.bkn.go.id/" target="_blank" rel="noopener noreferrer">Portal resmi SSCASN</a></li></ul><p class="small muted">Tautan resmi memerlukan internet. Materi dan semua fitur latihan tidak memerlukannya. Acuan dicantumkan 1 Desember 2026.</p></section><section class="card"><h2>Pakai langsung dari laptop</h2><ol class="checklist"><li>Buka file <span class="inline-code">index.html</span> di Edge, Chrome, atau Firefox modern.</li><li>Pertahankan keempat file aplikasi di folder yang sama agar tampilan dan soal tetap termuat.</li><li>Mulai dari Materi → Latihan → Simulasi CAT → Hasil belajar.</li><li>Jangan menghapus data browser jika ingin mempertahankan progres.</li><li>Saat simulasi berlangsung, timer tetap berjalan walaupun halaman ditutup. Saat dibuka kembali, waktu dihitung dari tenggat awal.</li></ol><h3>Batasan penting</h3><p>Soal, materi, pembahasan, dan bobot TKP ditulis khusus untuk aplikasi belajar ini. Tidak menyalin paket resmi, tidak menjamin soal keluar, dan tidak menyediakan bocoran. Sebagian soal dasar sengaja sederhana untuk membangun konsep; tingkat kesulitan ujian asli dapat berbeda.</p><p>Soal yang diulang berasal dari bank yang sama. Hasil bukan sertifikat atau prediksi kelulusan. Aplikasi tidak mengirim jawaban, data, atau statistik ke layanan mana pun.</p><p class="small muted">Penyimpanan lokal untuk file offline bergantung pada izin browser. Jika gagal, aplikasi menampilkan peringatan. Jangan mengandalkan mode privat untuk menyimpan progres.</p></section></div>`;
    main.insertAdjacentHTML("beforeend", `<section class="card" style="margin-top:18px"><h2>Pengingat mandiri dalam simulasi</h2><p>Simulasi baru mencatat jumlah perpindahan dari soal ke menu lain dan saat browser melaporkan tab tidak terlihat. Catatan disimpan lokal bersama hasil dan tidak mengurangi nilai. Peringatan tersebut dapat terjadi karena notifikasi, gangguan, atau kebutuhan aksesibilitas; bukan bukti kecurangan.</p><p>Pencatatan hanya bekerja ketika halaman berjalan dan peristiwa dilaporkan browser; tidak dapat mengawasi perangkat lain, seluruh aktivitas komputer, atau kejadian saat browser tertutup. Jam simulasi menggunakan jam perangkat, sehingga bukan sistem ujian aman. Saat browser ditutup, pengumpulan dilakukan ketika halaman dibuka lagi setelah waktu habis.</p><p>Tombol layar penuh bersifat opsional dan bergantung pada dukungan browser. Simulasi dapat dilanjutkan walau layar penuh tidak tersedia. Tidak ada akses kamera atau mikrofon, rekaman, atau pengawas manusia.</p></section>`);
  }

  function render() {
    const [page = "beranda", arg] = location.hash.slice(1).split("/");
    const route = ["materi", "latihan", "simulasi", "riwayat", "sumber", "kerjakan", "hasil", "beranda"].includes(page) ? page : "beranda";
    if (examPageOpen && route !== "kerjakan" && state.active?.monitor) {
      state.active.monitor.siteChanges++;
      save();
      showExamNotice("Anda meninggalkan halaman soal.");
    }
    examPageOpen = route === "kerjakan" && state.active?.mode === "exam";
    const activeNav = route === "kerjakan" ? (state.active?.mode === "exam" ? "simulasi" : "latihan") : route === "hasil" ? "riwayat" : route;
    document.querySelectorAll("nav a").forEach(a => a.getAttribute("href") === `#${activeNav}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    if (route === "materi") materials(SECTIONS.includes(arg) ? arg : "ALL");
    else if (route === "latihan") setup("practice", SECTIONS.includes(arg) ? arg : "ALL");
    else if (route === "simulasi") setup("exam");
    else if (route === "kerjakan") quiz();
    else if (route === "riwayat") history();
    else if (route === "hasil") result(arg);
    else if (route === "sumber") sources();
    else home();
    document.title = `${({ beranda: "Belajar, latihan, simulasi", materi: "Materi SKD", latihan: "Latihan terarah", simulasi: "Simulasi CAT", kerjakan: "Sesi aktif", riwayat: "Hasil belajar", hasil: "Pembahasan hasil", sumber: "Acuan & cara pakai" })[route]} | Ruang SKD`;
    window.scrollTo(0, 0);
  }

  main.addEventListener("input", event => {
    if (event.target.id === "lesson-search") renderLessons();
  });
  main.addEventListener("change", event => {
    const el = event.target;
    if (el.id === "lesson-section") renderLessons();
    else if (el.id === "practice-section") updateTopics();
    else if (el.id === "practice-topic" || el.id === "practice-count") updatePool();
    else if (el.id === "review-filter") {
      const a = state.history.find(a => a.id === document.querySelector("#review-list").dataset.attempt);
      if (a) renderReview(a, el.value);
    } else if (el.name === "answer" && state.active) {
      if (expireIfNeeded()) return;
      const a = state.active;
      const id = a.ids[a.current];
      const value = Number(el.value);
      if (a.mode === "practice" && a.checked.includes(id)) return;
      if (!Number.isInteger(value) || value < 0 || value > 4) return;
      a.answers[id] = value;
      save();
      updateQuizStatus();
    }
  });
  main.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button || button.disabled) return;
    if (expireIfNeeded()) return;
    const action = button.dataset.action;
    const a = state.active;
    if (action === "start") start(button.dataset.mode);
    else if (action === "read") {
      const id = button.dataset.id;
      state.read = state.read.includes(id) ? state.read.filter(item => item !== id) : [...state.read, id];
      save();
      const expanded = [...main.querySelectorAll(".lesson")].map((el, i) => el.open ? i : -1).filter(i => i !== -1);
      renderLessons();
      const lessons = main.querySelectorAll(".lesson");
      expanded.forEach(i => { if (lessons[i]) lessons[i].open = true; });
      main.querySelector(`[data-action="read"][data-id="${id}"]`)?.focus();
    } else if (action === "move" && a) {
      const index = Number(button.dataset.index);
      if (Number.isInteger(index) && index >= 0 && index < a.ids.length) {
        a.current = index;
        save();
        quiz();
        main.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
    } else if (action === "flag" && a) {
      const id = a.ids[a.current];
      a.flags = a.flags.includes(id) ? a.flags.filter(item => item !== id) : [...a.flags, id];
      save();
      quiz();
      main.querySelector('[data-action="flag"]').focus();
    } else if (action === "check" && a?.mode === "practice") {
      const id = a.ids[a.current];
      if (a.answers[id] !== undefined && !a.checked.includes(id)) {
        a.checked.push(id);
        save();
        quiz();
      }
    } else if (action === "fullscreen" && a?.mode === "exam") {
      toggleFullscreen();
    } else if (action === "finish") requestFinish();
    else if (action === "clear-history") ask("Hapus riwayat hasil?", "Semua sesi yang sudah selesai akan dihapus dari browser ini. Sesi aktif dan tanda materi dibaca tetap dipertahankan.", () => {
      state.history = [];
      save();
      history();
    }, "Hapus riwayat");
  });
  document.querySelector("#dialog-cancel").addEventListener("click", () => { modalAction = null; dialog.close(); });
  document.querySelector("#dialog-confirm").addEventListener("click", () => {
    const action = modalAction;
    modalAction = null;
    dialog.close();
    action?.();
  });
  dialog.addEventListener("cancel", () => { modalAction = null; });
  document.querySelector(".skip").addEventListener("click", event => {
    event.preventDefault();
    main.focus();
    main.scrollIntoView({ block: "start" });
  });
  function showExamNotice(message) {
    if (!state.active?.monitor) return;
    const { tabChanges, siteChanges } = state.active.monitor;
    examNotice.textContent = `${message} Timer tetap berjalan. Tab tidak terlihat: ${tabChanges} kali; meninggalkan soal di website: ${siteChanges} kali. Ini hanya pengingat, bukan bukti kecurangan.`;
    examNotice.hidden = false;
    const count = document.querySelector("#monitor-count");
    if (count) count.textContent = `Tab tidak terlihat: ${tabChanges} kali · meninggalkan soal di website: ${siteChanges} kali.`;
  }
  async function toggleFullscreen() {
    const message = document.querySelector("#fullscreen-message");
    try {
      if (document.fullscreenElement) {
        if (!document.exitFullscreen) throw new Error("Browser tidak mendukung keluar dari layar penuh melalui tombol ini.");
        await document.exitFullscreen();
      } else {
        if (!document.documentElement.requestFullscreen) throw new Error("Browser tidak mendukung layar penuh.");
        await document.documentElement.requestFullscreen();
      }
      if (message) message.textContent = document.fullscreenElement ? "Layar penuh aktif. Tekan Esc untuk keluar." : "Layar penuh tidak aktif.";
    } catch (error) {
      if (message) message.textContent = `Layar penuh tidak dapat diubah: ${error.message}. Simulasi tetap berjalan.`;
    }
  }
  function expireIfNeeded() {
    if (state.active?.mode === "exam" && remainingSeconds(state.active) === 0) {
      finish(state.active.id, true);
      return true;
    }
    return false;
  }
  window.addEventListener("hashchange", () => { if (!expireIfNeeded()) render(); });
  document.addEventListener("visibilitychange", () => {
    if (expireIfNeeded()) return;
    if (document.hidden && state.active?.monitor) {
      state.active.monitor.tabChanges++;
      save();
    } else if (!document.hidden) {
      if (state.active?.monitor?.tabChanges) showExamNotice("Tab kembali terlihat.");
      updateTimer();
    }
  });
  document.addEventListener("fullscreenchange", () => {
    const button = main.querySelector('[data-action="fullscreen"]');
    if (button) button.textContent = document.fullscreenElement ? "Keluar layar penuh" : "Gunakan layar penuh";
  });
  state = load();
  if (!expireIfNeeded()) render();
  setInterval(() => { if (!expireIfNeeded()) updateTimer(); }, 500);
})();
