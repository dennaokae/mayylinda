// Structured 10-chapter summary data for JP_01_Machining_and_metal_processing (JAIM/AOTS 2026)
window.CHAPTERS_DATA = [
  {
    id: 1,
    jp: "試験の概要と学び方",
    idTitle: "Ringkasan Ujian & Cara Belajar",
    pages: "hal. 1–4",
    color: "indigo",
    overview: "Gambaran resmi ujian evaluasi Tokutei Ginou (SSW) 1 bidang Manufaktur kategori Pemesinan & Pengolahan Logam (機械金属加工区分) edisi Juli 2026.",
    points: [
      "Level setara Ujian Sertifikasi Keterampilan Jepang Tingkat 3 (技能検定3級).",
      "Dilaksanakan dengan sistem komputer (CBT) dalam bahasa Jepang (semua kanji diberi furigana).",
      "Syarat usia minimum: 17 tahun (khusus warga negara Indonesia: 18 tahun pada hari ujian).",
      "Tips belajar: pahami kosakata kunci di tiap bab, kerjakan soal latihan A/B, dan latih membaca angka serta gambar teknik."
    ],
    table: {
      title: "Format & Kriteria Kelulusan Ujian",
      headers: ["Bagian Ujian", "Jumlah Soal", "Format", "Waktu", "Syarat Lulus"],
      rows: [
        ["Ujian Teori (学科試験)", "30 soal", "Benar / Salah (真偽法)", "40 menit", "≥ 65%"],
        ["Ujian Praktik (実技試験)", "10 soal", "Pilihan Ganda (多肢選択)", "40 menit", "≥ 60%"]
      ]
    }
  },
  {
    id: 2,
    jp: "安全衛生",
    idTitle: "Keselamatan & Kesehatan Kerja",
    pages: "hal. 5–24",
    color: "emerald",
    overview: "Aturan dasar keselamatan di pabrik Jepang: pakaian kerja aman, Hou-Ren-So, 5S, Santei, pelatihan keselamatan (KYT/OJT), APD, hukum Heinrich, dan rambu keselamatan.",
    points: [
      "Hou-Ren-So (ほうれんそう): 報告 (laporan hasil/progres), 連絡 (info/jadwal), 相談 (konsultasi saat ada masalah).",
      "Hukum Heinrich: 1 kecelakaan fatal : 29 kecelakaan ringan : 300 kejadian nyaris celaka (ヒヤリ・ハット).",
      "Pelatihan khusus (特別教育) wajib sebelum pekerjaan sangat berbahaya seperti forklift, robot industri, dan rigging (玉掛け).",
      "Rambu larangan berwarna merah (禁止表示), peringatan/bahaya berwarna kuning (注意表示), dan bahan kimia memakai simbol GHS."
    ],
    table: {
      title: "5S & Santei (三定)",
      headers: ["Istilah", "Bahasa Jepang", "Arti Praktis"],
      rows: [
        ["Seiri", "整理 (せいり)", "Pisahkan yang perlu & buang yang tidak perlu"],
        ["Seiton", "整頓 (せいとん)", "Tata rapi di tempat tetap agar mudah diambil"],
        ["Seisou", "清掃 (せいそう)", "Bersihkan kotoran dan sampah"],
        ["Seiketsu", "清潔 (せいけつ)", "Pertahankan kondisi bersih setiap saat"],
        ["Shitsuke", "躾 (しつけ)", "Biasakan disiplin mematuhi aturan kerja"],
        ["Santei", "定位・定品・定量", "Tempat tetap, barang tetap, jumlah tetap"]
      ]
    }
  },
  {
    id: 3,
    jp: "品質管理",
    idTitle: "Pengendalian Kualitas (QC)",
    pages: "hal. 25–38",
    color: "sky",
    overview: "Konsep dasar mutu (QCDS), siklus PDCA, 4M, Prinsip 3 Nyata (三現主義), standardisasi, QC7 Tools, serta standar ISO, JIS, dan satuan dasar SI.",
    points: [
      "QCDS: Quality (品質), Cost (コスト), Delivery (納期), Safety (安全).",
      "Siklus PDCA: Plan (計画) → Do (実行) → Check (評価) → Act (改善).",
      "4M faktor produksi: Man (作業者), Machine (機械・設備), Material (材料・部品), Method (方法).",
      "Sangen Shugi (三現主義): 現場 (lokasi nyata), 現物 (benda nyata), 現実 (fakta nyata)."
    ],
    table: {
      title: "7 Satuan Dasar SI (国際単位系)",
      headers: ["Besaran", "Satuan Jepang", "Simbol"],
      rows: [
        ["Panjang (長さ)", "メートル", "m"],
        ["Massa (質量)", "キログラム", "kg"],
        ["Arus listrik (電流)", "アンペア", "A"],
        ["Waktu (時間)", "秒", "s"],
        ["Jumlah zat (物質量)", "モル", "mol"],
        ["Intensitas cahaya (光度)", "カンデラ", "cd"],
        ["Suhu termodinamika (熱力学温度)", "ケルビン", "K"]
      ]
    }
  },
  {
    id: 4,
    jp: "一般知識",
    idTitle: "Pengetahuan Umum (Kimia, 3R, Listrik)",
    pages: "hal. 39–42",
    color: "amber",
    overview: "Dasar-dasar kimia lapangan (pH, oksidasi/reduksi, berat jenis), pemanfaatan sumber daya (3R & ekonomi sirkular), dan pengantar listrik.",
    points: [
      "Skala pH: pH < 7 bersifat Asam (酸性), pH = 7 Netral (中性), pH > 7 Basa/Alkali (アルカリ性).",
      "Oksidasi (酸化): zat berikatan dengan oksigen (contoh: besi berkarat). Kebalikannya adalah Reduksi (還元).",
      "Berat jenis (比重): perbandingan berat zat terhadap air (air = 1,0). Lebih ringan dari 1 mengapung, lebih berat tenggelam.",
      "3R: Reduce (kurangi limbah), Reuse (pakai ulang), Recycle (daur ulang)."
    ],
    table: null
  },
  {
    id: 5,
    jp: "検査",
    idTitle: "Inspeksi & Pengujian Material",
    pages: "hal. 43–60",
    color: "rose",
    overview: "Jenis inspeksi mutu (100% vs sampling, merusak vs tak merusak), perhitungan persentase cacat (不適合品率), serta metode uji material mekanik dan NDT.",
    points: [
      "Rumus persentase produk cacat: 不適合品率 (%) = (Jumlah NG ÷ Total Sampel) × 100%.",
      "Data ukur (計量値): angka kontinu seperti panjang (mm) & berat (kg). Data hitung (計数値): angka diskrit seperti jumlah produk NG.",
      "Uji merusak (破壊検査): uji tarik, kekerasan, impak, tekuk, kelelahan (fatigue).",
      "Uji tak merusak (非破壊検査 / NDT): inspeksi visual, penetran cair (PT), magnetik (MT), ultrasonik (UT), radiografi (RT)."
    ],
    table: {
      title: "Ringkasan Metode Uji Kekerasan (硬さ試験)",
      headers: ["Metode", "Indenter / Prinsip", "Catatan"],
      rows: [
        ["Rockwell (ロックウェル)", "Bola baja / kerucut berlian", "Cepat, paling banyak dipakai di pabrik"],
        ["Brinell (ブリネル)", "Bola baja keras", "Untuk material lunak–menengah"],
        ["Vickers (ビッカース)", "Piramida berlian", "Dari tipis hingga sangat keras"],
        ["Shore (ショア)", "Pantulan palu kecil", "Cepat, tak merusak permukaan besar"]
      ]
    }
  },
  {
    id: 6,
    jp: "測定",
    idTitle: "Pengukuran & Alat Ukur Presisi",
    pages: "hal. 61–78",
    color: "teal",
    overview: "Dasar pengukuran & kalibrasi (校正), penggunaan dan pembacaan jangka sorong (ノギス), mikrometer, dial gauge, penggaris baja, height/depth gauge, CMM, dan limit gauge.",
    points: [
      "Kalibrasi (校正) wajib dilakukan secara berkala untuk menjaga ketelitian dan mencegah kesalahan ukur (誤差).",
      "Jangka sorong (ノギス) mengukur diameter luar, dalam, dan kedalaman (ketelitian umumnya 0,05 mm atau 0,02 mm).",
      "Mikrometer (マイクロメータ) lebih presisi (0,01 mm); putar ratchet stop agar tekanan pengukuran selalu seragam.",
      "Dial gauge dipakai untuk pengukuran perbandingan (比較測定) bersama meja rata (定盤) dan gauge acuan (基準ゲージ)."
    ],
    table: {
      title: "Perbandingan Alat Ukur Utama",
      headers: ["Alat", "Fungsi Utama", "Jenis"],
      rows: [
        ["ノギス (Caliper)", "Diameter luar, dalam, kedalaman", "Langsung"],
        ["マイクロメータ", "Diameter luar/tebal presisi tinggi", "Langsung"],
        ["ダイヤルゲージ", "Beda tinggi, kerataan, runout", "Perbandingan"],
        ["ハイトゲージ", "Ketinggian benda di atas meja rata", "Langsung"],
        ["限界ゲージ", "Cek cepat OK/NG (通り側 / 止まり側)", "Batas"]
      ]
    }
  },
  {
    id: 7,
    jp: "製図",
    idTitle: "Gambar Teknik (JIS Drafting)",
    pages: "hal. 79–99",
    color: "indigo",
    overview: "Standar kertas & skala, jenis garis, proyeksi sudut ketiga (第三角法), tampak depan & potongan, simbol dimensi, toleransi, GD&T (幾何公差), tekstur permukaan, dan simbol las.",
    points: [
      "Proyeksi sudut ketiga (第三角法): standar gambar teknik mesin Jepang (tampak atas di atas, tampak kanan di kanan).",
      "Satuan dimensi pada gambar mesin Jepang selalu dalam milimeter (mm) tanpa menulis ulang 'mm'.",
      "Garis tegas tebal (太い実線) = kontur luar; Garis putus-putus (破線) = bagian tersembunyi; Titik-garis tipis (細い一点鎖線) = garis sumbu.",
      "Ukuran referensi ditulis dalam tanda kurung, mis. (50). Chamfer 45° ditulis C2."
    ],
    table: {
      title: "Simbol Bantu Dimensi (寸法補助記号)",
      headers: ["Simbol", "Nama Jepang", "Arti"],
      rows: [
        ["⌀", "直径 (ちょっけい)", "Diameter lingkaran/silinder"],
        ["R", "半径 (はんけい)", "Jari-jari / radius"],
        ["□", "正方形 (せいほうけい)", "Panjang sisi persegi"],
        ["C", "面取り (めんとり)", "Chamfer sudut 45°"],
        ["t", "厚さ (あつさ)", "Ketebalan pelat"]
      ]
    }
  },
  {
    id: 8,
    jp: "機械の操作・管理",
    idTitle: "Operasi & Pengelolaan Mesin",
    pages: "hal. 100–114",
    color: "emerald",
    overview: "Prinsip keselamatan operasi mesin (bor, gerinda, bubut, crane, impact wrench), pemilihan APD, penanganan kebakaran Kelas A/B/C, 5S, instruksi kerja, dan pemeliharaan preventif.",
    points: [
      "DILARANG memakai sarung tangan saat mengoperasikan mesin berputar (mesin bor/ボール盤, bubut/旋盤) karena risiko terlilit!",
      "Masker debu (防塵マスク) TIDAK bisa menyaring gas beracun — gunakan masker anti-racun (防毒マスク).",
      "Jika terjadi bunyi/bau/getaran abnormal: segera hentikan mesin, lalu lapor atasan.",
      "Pemeliharaan preventif (予防保全) dilakukan lewat pengecekan harian (日常点検) dan berkala (定期点検)."
    ],
    table: {
      title: "Klasifikasi Kebakaran & Cara Pemadaman",
      headers: ["Jenis", "Bahan Terbakar", "Cara Padamkan"],
      rows: [
        ["A火災 (Umum)", "Kayu, kertas, kain", "Air (mendinginkan)"],
        ["B火災 (Minyak)", "Bensin, oli, minyak goreng", "Busa/bubuk (JANGAN air!)"],
        ["C火災 (Listrik)", "Stopkontak, kabel, panel", "Putus listrik + bubuk/CO2 (JANGAN air!)"]
      ]
    }
  },
  {
    id: 9,
    jp: "金属材料、金属加工",
    idTitle: "Material Logam & Teknik Pengolahan",
    pages: "hal. 115–134",
    color: "amber",
    overview: "Sifat fisik & mekanik logam (densitas, titik leleh, konduktivitas, elastisitas vs plastisitas), perlakuan panas (焼入れ/焼戻し/焼なまし), pemesinan potong, gerinda, las, cor, serta inspeksi NDT.",
    points: [
      "Elastisitas (弾性): kembali ke bentuk awal saat beban dilepas. Plastisitas (塑性): berubah bentuk permanen.",
      "Quenching (焼入れ): panaskan lalu dinginkan cepat agar KERAS. Tempering (焼戻し): kurangi kerapuhan agar ulet.",
      "Annealing (焼なまし): dinginkan perlahan agar LUNAK dan mudah dikerjakan.",
      "Tatal/beram (削りくず) sangat tajam & panas — jangan disentuh tangan kosong, bersihkan dengan sikat/kuas."
    ],
    table: {
      title: "4 Jenis Perlakuan Panas Utama (熱処理)",
      headers: ["Proses", "Pendinginan", "Hasil Utama"],
      rows: [
        ["焼入れ (Quenching)", "Cepat (air/oli)", "Logam menjadi sangat keras"],
        ["焼戻し (Tempering)", "Pemanasan ulang suhu sedang", "Mengurangi getas, menambah ulet"],
        ["焼なまし (Annealing)", "Sangat lambat", "Melunakkan, melepas tegangan dalam"],
        ["表面硬化 (Case hardening)", "Permukaan saja", "Luar keras, inti tetap tangguh"]
      ]
    }
  },
  {
    id: 10,
    jp: "電気機器、成形、塗装、包装、アルミニウム圧延、押出製品製造",
    idTitle: "Listrik, Molding, Cat, Kemas, Rolling & Ekstrusi",
    pages: "hal. 135–160",
    color: "sky",
    overview: "Hukum Ohm (V = I × R), pencegahan sengatan listrik & grounding, komponen elektronik, molding plastik, pengecatan, pengemasan, pengerolan aluminium (hot vs cold rolling), dan ekstrusi.",
    points: [
      "Hukum Ohm: V = I × R (V = tegangan, I = arus, R = hambatan). Selalu lakukan grounding (アース).",
      "Komponen dasar: konduktor (tembaga/aluminium), isolator (karet/plastik), semikonduktor, kapasitor, dioda, transistor.",
      "Oli pengerolan (圧延油) berfungsi ganda: pelumas (潤滑) untuk mengurangi gesekan sekaligus pendingin (冷却).",
      "Ekstrusi (押出加工): billet aluminium dipanaskan 400–500°C lalu ditekan lewat dies; jaga dies & run-out table bebas goresan/debu."
    ],
    table: {
      title: "Hot Rolling vs Cold Rolling",
      headers: ["Aspek", "熱間圧延 (Hot Rolling)", "冷間圧延 (Cold Rolling)"],
      rows: [
        ["Suhu", "Dipanaskan hingga lunak", "Suhu ruang (常温)"],
        ["Gaya tekan", "Lebih ringan & mudah dibentuk", "Lebih besar, material mengeras"],
        ["Permukaan", "Ada lapisan oksida (kusam)", "Halus, mengilap, presisi tinggi"]
      ]
    }
  }
];
