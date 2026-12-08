/**
 * Round 12 (2026-12-04): a Duty Free product's own category, suppliers as
 * rides pick-up places (town + position), the places' new kinds, and in
 * Recruitment the Companies page, "Add a recruiter" and the candidate filters
 * the statistics link to — in all seven languages here.
 */
export const en = {
  // --- Duty Free: a product sits in one category
  "df.product.category": "Category",
  "df.product.pickCategory": "Choose a category",
  "df.product.noCategory": "No category",
  "df.product.toConfirm": "to confirm",
  "df.product.toConfirmHint": "Taken from its shop: check the product's own category and save.",
  "df.shops.categoriesHint": "The categories of its products",

  // --- Suppliers and places
  "tr.sup.placeHint": "With a town and a position, the supplier is offered as a pick-up and drop-off place for rides.",
  "tr.sup.isPlace": "Rides pick-up place",
  "tr.kind.PROPERTY": "Real estate",
  "tr.kind.AGENCY": "Agency / supplier",
  "tr.places.linked.PROPERTY": "From a property",
  "tr.places.linked.SUPPLIER": "From a supplier",

  // --- Recruitment: companies
  "nav.jobs.companies": "Companies",
  "jobs.co.description": "The companies postings are for. Those that recruit through Flexi are offered in the posting forms.",
  "jobs.co.new": "New company",
  "jobs.co.newLink": "+ New company",
  "jobs.co.dialogBody": "Kept for recruitment; it shows in Our partners only if “Show on the homepage” is on.",
  "jobs.co.activeSwitch": "Active",
  "jobs.co.logoHint": "Optional, unless the company is shown on the homepage.",
  "jobs.co.logoNeeded": "A logo is needed to show it on the homepage.",
  "jobs.co.onHomepage": "Homepage",
  "jobs.co.postings": "Postings",
  "jobs.co.empty": "No companies yet.",
  "jobs.co.yes": "Yes",

  // --- Recruitment: the office adds a recruiter
  "jobs.rec.add": "Add a recruiter",
  "jobs.rec.addBody": "Approved at once. A phone number already known is linked to that customer; otherwise a contact is created, and signing up later with this number gives them access.",
  "jobs.rec.addSubmit": "Add and approve",
  "jobs.rec.added": "Recruiter added and approved",

  // --- Recruitment: candidate filters the statistics link to
  "jobs.filter.stage": "Stage",
  "jobs.filter.anyStage": "Any stage",
  "jobs.filter.blacklistAny": "Blacklist: any",
  "jobs.filter.blacklistOnly": "Blacklisted only"
};

type Lang = Record<keyof typeof en, string>;

export const fr: Lang = {
  "df.product.category": "Catégorie",
  "df.product.pickCategory": "Choisir une catégorie",
  "df.product.noCategory": "Sans catégorie",
  "df.product.toConfirm": "à confirmer",
  "df.product.toConfirmHint": "Reprise de sa boutique : vérifiez la catégorie du produit et enregistrez.",
  "df.shops.categoriesHint": "Les catégories de ses produits",

  "tr.sup.placeHint": "Avec une ville et une position, le fournisseur est proposé comme lieu de prise en charge et de dépose pour les courses.",
  "tr.sup.isPlace": "Lieu de prise en charge",
  "tr.kind.PROPERTY": "Immobilier",
  "tr.kind.AGENCY": "Agence / fournisseur",
  "tr.places.linked.PROPERTY": "Bien immobilier du catalogue",
  "tr.places.linked.SUPPLIER": "Fournisseur du catalogue",

  "nav.jobs.companies": "Entreprises",
  "jobs.co.description": "Les entreprises pour lesquelles on publie des offres. Celles qui recrutent via Flexi sont proposées dans les formulaires d’offre.",
  "jobs.co.new": "Nouvelle entreprise",
  "jobs.co.newLink": "+ Nouvelle entreprise",
  "jobs.co.dialogBody": "Gardée pour le recrutement ; elle n’apparaît dans « Nos partenaires » que si « Afficher sur la page d’accueil » est activé.",
  "jobs.co.activeSwitch": "Active",
  "jobs.co.logoHint": "Facultatif, sauf si l’entreprise est affichée sur la page d’accueil.",
  "jobs.co.logoNeeded": "Un logo est nécessaire pour l’afficher sur la page d’accueil.",
  "jobs.co.onHomepage": "Page d’accueil",
  "jobs.co.postings": "Offres",
  "jobs.co.empty": "Aucune entreprise pour l’instant.",
  "jobs.co.yes": "Oui",

  "jobs.rec.add": "Ajouter un recruteur",
  "jobs.rec.addBody": "Approuvé tout de suite. Un numéro déjà connu est rattaché à ce client ; sinon un contact est créé, et une inscription plus tard avec ce numéro lui donne accès.",
  "jobs.rec.addSubmit": "Ajouter et approuver",
  "jobs.rec.added": "Recruteur ajouté et approuvé",

  "jobs.filter.stage": "Étape",
  "jobs.filter.anyStage": "Toutes les étapes",
  "jobs.filter.blacklistAny": "Liste noire : tous",
  "jobs.filter.blacklistOnly": "Sur liste noire uniquement"
};

export const pt: Lang = {
  "df.product.category": "Categoria",
  "df.product.pickCategory": "Escolher uma categoria",
  "df.product.noCategory": "Sem categoria",
  "df.product.toConfirm": "a confirmar",
  "df.product.toConfirmHint": "Retomada da loja: verifique a categoria do produto e guarde.",
  "df.shops.categoriesHint": "As categorias dos seus produtos",

  "tr.sup.placeHint": "Com uma cidade e uma posição, o fornecedor é proposto como local de recolha e de largada para as viagens.",
  "tr.sup.isPlace": "Local de recolha",
  "tr.kind.PROPERTY": "Imobiliário",
  "tr.kind.AGENCY": "Agência / fornecedor",
  "tr.places.linked.PROPERTY": "Imóvel do catálogo",
  "tr.places.linked.SUPPLIER": "Fornecedor do catálogo",

  "nav.jobs.companies": "Empresas",
  "jobs.co.description": "As empresas para as quais se publicam ofertas. As que recrutam através da Flexi são propostas nos formulários de oferta.",
  "jobs.co.new": "Nova empresa",
  "jobs.co.newLink": "+ Nova empresa",
  "jobs.co.dialogBody": "Mantida para o recrutamento; só aparece em «Os nossos parceiros» se «Mostrar na página inicial» estiver ativo.",
  "jobs.co.activeSwitch": "Ativa",
  "jobs.co.logoHint": "Opcional, exceto se a empresa for mostrada na página inicial.",
  "jobs.co.logoNeeded": "É necessário um logótipo para a mostrar na página inicial.",
  "jobs.co.onHomepage": "Página inicial",
  "jobs.co.postings": "Ofertas",
  "jobs.co.empty": "Ainda não há empresas.",
  "jobs.co.yes": "Sim",

  "jobs.rec.add": "Adicionar um recrutador",
  "jobs.rec.addBody": "Aprovado de imediato. Um número já conhecido fica ligado a esse cliente; caso contrário é criado um contacto, e um registo posterior com este número dá-lhe acesso.",
  "jobs.rec.addSubmit": "Adicionar e aprovar",
  "jobs.rec.added": "Recrutador adicionado e aprovado",

  "jobs.filter.stage": "Etapa",
  "jobs.filter.anyStage": "Todas as etapas",
  "jobs.filter.blacklistAny": "Lista negra: todos",
  "jobs.filter.blacklistOnly": "Só na lista negra"
};

export const es: Lang = {
  "df.product.category": "Categoría",
  "df.product.pickCategory": "Elegir una categoría",
  "df.product.noCategory": "Sin categoría",
  "df.product.toConfirm": "por confirmar",
  "df.product.toConfirmHint": "Tomada de su tienda: compruebe la categoría del producto y guarde.",
  "df.shops.categoriesHint": "Las categorías de sus productos",

  "tr.sup.placeHint": "Con una ciudad y una posición, el proveedor se ofrece como lugar de recogida y de destino para los viajes.",
  "tr.sup.isPlace": "Lugar de recogida",
  "tr.kind.PROPERTY": "Bienes raíces",
  "tr.kind.AGENCY": "Agencia / proveedor",
  "tr.places.linked.PROPERTY": "Inmueble del catálogo",
  "tr.places.linked.SUPPLIER": "Proveedor del catálogo",

  "nav.jobs.companies": "Empresas",
  "jobs.co.description": "Las empresas para las que se publican ofertas. Las que contratan a través de Flexi se ofrecen en los formularios de oferta.",
  "jobs.co.new": "Nueva empresa",
  "jobs.co.newLink": "+ Nueva empresa",
  "jobs.co.dialogBody": "Se guarda para la contratación; solo aparece en «Nuestros socios» si «Mostrar en la página de inicio» está activado.",
  "jobs.co.activeSwitch": "Activa",
  "jobs.co.logoHint": "Opcional, salvo si la empresa se muestra en la página de inicio.",
  "jobs.co.logoNeeded": "Se necesita un logotipo para mostrarla en la página de inicio.",
  "jobs.co.onHomepage": "Página de inicio",
  "jobs.co.postings": "Ofertas",
  "jobs.co.empty": "Aún no hay empresas.",
  "jobs.co.yes": "Sí",

  "jobs.rec.add": "Añadir un reclutador",
  "jobs.rec.addBody": "Aprobado al instante. Un número ya conocido se vincula a ese cliente; si no, se crea un contacto, y un registro posterior con este número le da acceso.",
  "jobs.rec.addSubmit": "Añadir y aprobar",
  "jobs.rec.added": "Reclutador añadido y aprobado",

  "jobs.filter.stage": "Etapa",
  "jobs.filter.anyStage": "Todas las etapas",
  "jobs.filter.blacklistAny": "Lista negra: todos",
  "jobs.filter.blacklistOnly": "Solo en lista negra"
};

export const zh: Lang = {
  "df.product.category": "类别",
  "df.product.pickCategory": "选择类别",
  "df.product.noCategory": "无类别",
  "df.product.toConfirm": "待确认",
  "df.product.toConfirmHint": "沿用其店铺的类别：请核对商品自己的类别并保存。",
  "df.shops.categoriesHint": "其商品所属的类别",

  "tr.sup.placeHint": "填写城市和位置后，该供应商会作为行程的上车和下车地点提供。",
  "tr.sup.isPlace": "上车地点",
  "tr.kind.PROPERTY": "房地产",
  "tr.kind.AGENCY": "代理 / 供应商",
  "tr.places.linked.PROPERTY": "来自房产目录",
  "tr.places.linked.SUPPLIER": "来自供应商目录",

  "nav.jobs.companies": "企业",
  "jobs.co.description": "发布职位所属的企业。通过 Flexi 招聘的企业会出现在职位表单中。",
  "jobs.co.new": "新建企业",
  "jobs.co.newLink": "+ 新建企业",
  "jobs.co.dialogBody": "用于招聘；只有开启“在首页显示”后，才会出现在“我们的合作伙伴”中。",
  "jobs.co.activeSwitch": "启用",
  "jobs.co.logoHint": "可选，除非该企业显示在首页。",
  "jobs.co.logoNeeded": "要在首页显示，需要上传标志。",
  "jobs.co.onHomepage": "首页",
  "jobs.co.postings": "职位",
  "jobs.co.empty": "还没有企业。",
  "jobs.co.yes": "是",

  "jobs.rec.add": "添加招聘人员",
  "jobs.rec.addBody": "立即批准。已有的电话号码会关联到该客户；否则会创建一个联系人，日后用此号码注册即可获得访问权限。",
  "jobs.rec.addSubmit": "添加并批准",
  "jobs.rec.added": "招聘人员已添加并批准",

  "jobs.filter.stage": "阶段",
  "jobs.filter.anyStage": "所有阶段",
  "jobs.filter.blacklistAny": "黑名单：全部",
  "jobs.filter.blacklistOnly": "仅黑名单"
};

export const ar: Lang = {
  "df.product.category": "الفئة",
  "df.product.pickCategory": "اختر فئة",
  "df.product.noCategory": "بلا فئة",
  "df.product.toConfirm": "للتأكيد",
  "df.product.toConfirmHint": "مأخوذة من متجره: تحقق من فئة المنتج نفسه واحفظ.",
  "df.shops.categoriesHint": "فئات منتجاته",

  "tr.sup.placeHint": "مع مدينة وموقع، يُعرض المورّد كمكان للانطلاق والوصول في الرحلات.",
  "tr.sup.isPlace": "مكان انطلاق",
  "tr.kind.PROPERTY": "العقارات",
  "tr.kind.AGENCY": "وكالة / مورّد",
  "tr.places.linked.PROPERTY": "عقار من الكتالوج",
  "tr.places.linked.SUPPLIER": "مورّد من الكتالوج",

  "nav.jobs.companies": "الشركات",
  "jobs.co.description": "الشركات التي تُنشر لها عروض العمل. تظهر التي توظّف عبر Flexi في نماذج العروض.",
  "jobs.co.new": "شركة جديدة",
  "jobs.co.newLink": "+ شركة جديدة",
  "jobs.co.dialogBody": "محفوظة للتوظيف؛ لا تظهر في «شركاؤنا» إلا إذا فُعّل «العرض في الصفحة الرئيسية».",
  "jobs.co.activeSwitch": "نشطة",
  "jobs.co.logoHint": "اختياري، إلا إذا عُرضت الشركة في الصفحة الرئيسية.",
  "jobs.co.logoNeeded": "يلزم شعار لعرضها في الصفحة الرئيسية.",
  "jobs.co.onHomepage": "الصفحة الرئيسية",
  "jobs.co.postings": "العروض",
  "jobs.co.empty": "لا توجد شركات بعد.",
  "jobs.co.yes": "نعم",

  "jobs.rec.add": "إضافة مُوظِّف",
  "jobs.rec.addBody": "يُعتمد فورًا. يُربط رقم الهاتف المعروف بذلك العميل؛ وإلا يُنشأ جهة اتصال، والتسجيل لاحقًا بهذا الرقم يمنحه الوصول.",
  "jobs.rec.addSubmit": "إضافة واعتماد",
  "jobs.rec.added": "تمت إضافة المُوظِّف واعتماده",

  "jobs.filter.stage": "المرحلة",
  "jobs.filter.anyStage": "كل المراحل",
  "jobs.filter.blacklistAny": "القائمة السوداء: الكل",
  "jobs.filter.blacklistOnly": "في القائمة السوداء فقط"
};

export const ru: Lang = {
  "df.product.category": "Категория",
  "df.product.pickCategory": "Выберите категорию",
  "df.product.noCategory": "Без категории",
  "df.product.toConfirm": "подтвердить",
  "df.product.toConfirmHint": "Взята из магазина: проверьте категорию самого товара и сохраните.",
  "df.shops.categoriesHint": "Категории его товаров",

  "tr.sup.placeHint": "С городом и координатами поставщик предлагается как место посадки и высадки для поездок.",
  "tr.sup.isPlace": "Место посадки",
  "tr.kind.PROPERTY": "Недвижимость",
  "tr.kind.AGENCY": "Агентство / поставщик",
  "tr.places.linked.PROPERTY": "Объект из каталога",
  "tr.places.linked.SUPPLIER": "Поставщик из каталога",

  "nav.jobs.companies": "Компании",
  "jobs.co.description": "Компании, для которых публикуются вакансии. Те, что нанимают через Flexi, предлагаются в формах вакансий.",
  "jobs.co.new": "Новая компания",
  "jobs.co.newLink": "+ Новая компания",
  "jobs.co.dialogBody": "Хранится для найма; в «Наших партнёрах» появляется, только если включено «Показывать на главной».",
  "jobs.co.activeSwitch": "Активна",
  "jobs.co.logoHint": "Необязательно, если компания не показывается на главной.",
  "jobs.co.logoNeeded": "Чтобы показать её на главной, нужен логотип.",
  "jobs.co.onHomepage": "Главная",
  "jobs.co.postings": "Вакансии",
  "jobs.co.empty": "Компаний пока нет.",
  "jobs.co.yes": "Да",

  "jobs.rec.add": "Добавить рекрутера",
  "jobs.rec.addBody": "Одобряется сразу. Уже известный номер привязывается к этому клиенту; иначе создаётся контакт, и последующая регистрация с этим номером даёт ему доступ.",
  "jobs.rec.addSubmit": "Добавить и одобрить",
  "jobs.rec.added": "Рекрутер добавлен и одобрен",

  "jobs.filter.stage": "Этап",
  "jobs.filter.anyStage": "Все этапы",
  "jobs.filter.blacklistAny": "Чёрный список: все",
  "jobs.filter.blacklistOnly": "Только в чёрном списке"
};
