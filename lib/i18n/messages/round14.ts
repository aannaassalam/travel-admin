/**
 * Round 14 (2026-12-11): Equipment → Invoices (every invoice, and a new one
 * from a booking found here), the legal lines printed on contracts and
 * invoices, and a bus's class — in all seven languages here.
 */
export const en = {
  // --- Equipment → Invoices
  "nav.equipment.invoices": "Invoices",
  "eq.invoices.description": "Every invoice of equipment and car-rental bookings.",
  "eq.invoices.fromBooking": "Invoices can also be issued from a booking's page.",
  "eq.invoices.search": "Number, booking or client",
  "eq.invoices.all": "All",
  "eq.invoices.issued": "Issued",
  "eq.invoices.number": "Number",
  "eq.invoices.issuedAt": "Issued on",
  "eq.invoices.period": "Period",
  "eq.invoices.open": "Open",
  "eq.invoices.new": "New invoice",
  "eq.invoices.findBody": "Type a booking reference, or the client's name or phone. Equipment and car-rental bookings can be invoiced once paid.",
  "eq.invoices.findPlaceholder": "Reference, name or phone",
  "eq.invoices.findNone": "No equipment or car-rental booking matches.",
  "eq.invoices.one": "invoice",
  "eq.invoices.other": "invoices",

  // --- Settings: legal information
  "sys.settings.legalInfo": "Legal information",
  "sys.settings.legalInfoHint": "RCCM, Id. Nat., N° Impôt… one per line — printed at the top of contracts and invoices.",

  // --- Bus class
  "inv.listing.attr.busClass": "Class",
  "busClass.STANDARD": "Standard",
  "busClass.BUSINESS": "Business",
  "busClass.VIP": "VIP"
};

type Lang = Record<keyof typeof en, string>;

export const fr: Lang = {
  "nav.equipment.invoices": "Factures",
  "eq.invoices.description": "Toutes les factures des réservations d’équipements et de location de voitures.",
  "eq.invoices.fromBooking": "Les factures peuvent aussi être émises depuis la page d’une réservation.",
  "eq.invoices.search": "Numéro, réservation ou client",
  "eq.invoices.all": "Toutes",
  "eq.invoices.issued": "Émise",
  "eq.invoices.number": "Numéro",
  "eq.invoices.issuedAt": "Émise le",
  "eq.invoices.period": "Période",
  "eq.invoices.open": "Ouvrir",
  "eq.invoices.new": "Nouvelle facture",
  "eq.invoices.findBody": "Tapez une référence de réservation, ou le nom ou le téléphone du client. Les réservations d’équipements et de location de voitures se facturent une fois payées.",
  "eq.invoices.findPlaceholder": "Référence, nom ou téléphone",
  "eq.invoices.findNone": "Aucune réservation d’équipement ou de location de voiture ne correspond.",
  "eq.invoices.one": "facture",
  "eq.invoices.other": "factures",

  "sys.settings.legalInfo": "Mentions légales",
  "sys.settings.legalInfoHint": "RCCM, Id. Nat., N° Impôt… une par ligne — imprimées en haut des contrats et des factures.",

  "inv.listing.attr.busClass": "Classe",
  "busClass.STANDARD": "Simple",
  "busClass.BUSINESS": "Business",
  "busClass.VIP": "VIP"
};

export const pt: Lang = {
  "nav.equipment.invoices": "Faturas",
  "eq.invoices.description": "Todas as faturas das reservas de equipamentos e de aluguer de viaturas.",
  "eq.invoices.fromBooking": "As faturas também podem ser emitidas na página de uma reserva.",
  "eq.invoices.search": "Número, reserva ou cliente",
  "eq.invoices.all": "Todas",
  "eq.invoices.issued": "Emitida",
  "eq.invoices.number": "Número",
  "eq.invoices.issuedAt": "Emitida em",
  "eq.invoices.period": "Período",
  "eq.invoices.open": "Abrir",
  "eq.invoices.new": "Nova fatura",
  "eq.invoices.findBody": "Escreva a referência de uma reserva, ou o nome ou telefone do cliente. As reservas de equipamentos e de aluguer de viaturas faturam-se depois de pagas.",
  "eq.invoices.findPlaceholder": "Referência, nome ou telefone",
  "eq.invoices.findNone": "Nenhuma reserva de equipamento ou de aluguer de viatura corresponde.",
  "eq.invoices.one": "fatura",
  "eq.invoices.other": "faturas",

  "sys.settings.legalInfo": "Informações legais",
  "sys.settings.legalInfoHint": "RCCM, Id. Nat., N° Impôt… uma por linha — impressas no topo dos contratos e das faturas.",

  "inv.listing.attr.busClass": "Classe",
  "busClass.STANDARD": "Simples",
  "busClass.BUSINESS": "Executiva",
  "busClass.VIP": "VIP"
};

export const es: Lang = {
  "nav.equipment.invoices": "Facturas",
  "eq.invoices.description": "Todas las facturas de las reservas de equipos y de alquiler de coches.",
  "eq.invoices.fromBooking": "Las facturas también se pueden emitir desde la página de una reserva.",
  "eq.invoices.search": "Número, reserva o cliente",
  "eq.invoices.all": "Todas",
  "eq.invoices.issued": "Emitida",
  "eq.invoices.number": "Número",
  "eq.invoices.issuedAt": "Emitida el",
  "eq.invoices.period": "Periodo",
  "eq.invoices.open": "Abrir",
  "eq.invoices.new": "Nueva factura",
  "eq.invoices.findBody": "Escriba la referencia de una reserva, o el nombre o teléfono del cliente. Las reservas de equipos y de alquiler de coches se facturan una vez pagadas.",
  "eq.invoices.findPlaceholder": "Referencia, nombre o teléfono",
  "eq.invoices.findNone": "Ninguna reserva de equipo o de alquiler de coche coincide.",
  "eq.invoices.one": "factura",
  "eq.invoices.other": "facturas",

  "sys.settings.legalInfo": "Información legal",
  "sys.settings.legalInfoHint": "RCCM, Id. Nat., N° Impôt… una por línea — impresas en la parte superior de los contratos y las facturas.",

  "inv.listing.attr.busClass": "Clase",
  "busClass.STANDARD": "Estándar",
  "busClass.BUSINESS": "Business",
  "busClass.VIP": "VIP"
};

export const zh: Lang = {
  "nav.equipment.invoices": "发票",
  "eq.invoices.description": "设备和租车预订的所有发票。",
  "eq.invoices.fromBooking": "也可以在预订页面开具发票。",
  "eq.invoices.search": "编号、预订或客户",
  "eq.invoices.all": "全部",
  "eq.invoices.issued": "已开具",
  "eq.invoices.number": "编号",
  "eq.invoices.issuedAt": "开具日期",
  "eq.invoices.period": "期间",
  "eq.invoices.open": "打开",
  "eq.invoices.new": "新建发票",
  "eq.invoices.findBody": "输入预订编号，或客户的姓名或电话。设备和租车预订付款后即可开具发票。",
  "eq.invoices.findPlaceholder": "编号、姓名或电话",
  "eq.invoices.findNone": "没有匹配的设备或租车预订。",
  "eq.invoices.one": "张发票",
  "eq.invoices.other": "张发票",

  "sys.settings.legalInfo": "法律信息",
  "sys.settings.legalInfoHint": "RCCM、Id. Nat.、N° Impôt…… 每行一项——打印在合同和发票顶部。",

  "inv.listing.attr.busClass": "等级",
  "busClass.STANDARD": "普通",
  "busClass.BUSINESS": "商务",
  "busClass.VIP": "VIP"
};

export const ar: Lang = {
  "nav.equipment.invoices": "الفواتير",
  "eq.invoices.description": "جميع فواتير حجوزات المعدات وتأجير السيارات.",
  "eq.invoices.fromBooking": "يمكن أيضًا إصدار الفواتير من صفحة الحجز.",
  "eq.invoices.search": "الرقم أو الحجز أو العميل",
  "eq.invoices.all": "الكل",
  "eq.invoices.issued": "صادرة",
  "eq.invoices.number": "الرقم",
  "eq.invoices.issuedAt": "تاريخ الإصدار",
  "eq.invoices.period": "الفترة",
  "eq.invoices.open": "فتح",
  "eq.invoices.new": "فاتورة جديدة",
  "eq.invoices.findBody": "اكتب مرجع الحجز، أو اسم العميل أو هاتفه. تُصدر فواتير حجوزات المعدات وتأجير السيارات بعد الدفع.",
  "eq.invoices.findPlaceholder": "المرجع أو الاسم أو الهاتف",
  "eq.invoices.findNone": "لا يوجد حجز معدات أو تأجير سيارة مطابق.",
  "eq.invoices.one": "فاتورة",
  "eq.invoices.other": "فواتير",

  "sys.settings.legalInfo": "البيانات القانونية",
  "sys.settings.legalInfoHint": "RCCM، Id. Nat.، N° Impôt… بند في كل سطر — تُطبع أعلى العقود والفواتير.",

  "inv.listing.attr.busClass": "الدرجة",
  "busClass.STANDARD": "عادية",
  "busClass.BUSINESS": "رجال الأعمال",
  "busClass.VIP": "VIP"
};

export const ru: Lang = {
  "nav.equipment.invoices": "Счета",
  "eq.invoices.description": "Все счета по бронированиям оборудования и аренды автомобилей.",
  "eq.invoices.fromBooking": "Счета также можно выставить на странице бронирования.",
  "eq.invoices.search": "Номер, бронирование или клиент",
  "eq.invoices.all": "Все",
  "eq.invoices.issued": "Выставлен",
  "eq.invoices.number": "Номер",
  "eq.invoices.issuedAt": "Дата выставления",
  "eq.invoices.period": "Период",
  "eq.invoices.open": "Открыть",
  "eq.invoices.new": "Новый счёт",
  "eq.invoices.findBody": "Введите номер бронирования, имя или телефон клиента. Счета по бронированиям оборудования и аренды автомобилей выставляются после оплаты.",
  "eq.invoices.findPlaceholder": "Номер, имя или телефон",
  "eq.invoices.findNone": "Нет подходящих бронирований оборудования или аренды автомобилей.",
  "eq.invoices.one": "счёт",
  "eq.invoices.other": "счетов",

  "sys.settings.legalInfo": "Юридические сведения",
  "sys.settings.legalInfoHint": "RCCM, Id. Nat., N° Impôt… по одному в строке — печатаются вверху договоров и счетов.",

  "inv.listing.attr.busClass": "Класс",
  "busClass.STANDARD": "Стандарт",
  "busClass.BUSINESS": "Бизнес",
  "busClass.VIP": "VIP"
};
