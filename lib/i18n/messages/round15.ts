/**
 * Round 15 (2026-12-15): the makes and models of vehicles for sale — their
 * tab in the catalogue, and the vehicle form picking from them — in all seven
 * languages here.
 */
export const en = {
  "vs.cat.tab.makes": "Makes & models",
  "vs.cat.intro.makes": "The makes and their models offered on the vehicle form.",
  "vs.cat.add.makes": "Add a make",
  "vs.make.models": "Models",
  "vs.make.modelCount": "{n} model(s)",
  "vs.make.modelPlaceholder": "A model — or paste several lines",
  "vs.make.add": "Add",
  "vs.make.remove": "Remove {name}",
  "vs.make.noModels": "No model yet.",
  "vs.make.modelsMax": "300 models at most.",
  "vs.make.activeSwitch": "Active — offered on the vehicle form",
  "vs.make.deleteConsequence": "Vehicles saved with it keep their make and model; it is no longer offered on the vehicle form.",
  "vs.make.starterDone": "Common list added, {n} new make(s) — nothing already there was changed",
  "vs.make.choose": "Choose a make",
  "vs.make.chooseModel": "Choose a model",
  "vs.make.offList": "(off the list)",
  "vs.make.none": "No make in the list yet.",
  "vs.make.addSome": "Add makes and models"
};

type Lang = Record<keyof typeof en, string>;

export const fr: Lang = {
  "vs.cat.tab.makes": "Marques et modèles",
  "vs.cat.intro.makes": "Les marques et leurs modèles proposés dans la fiche du véhicule.",
  "vs.cat.add.makes": "Ajouter une marque",
  "vs.make.models": "Modèles",
  "vs.make.modelCount": "{n} modèle(s)",
  "vs.make.modelPlaceholder": "Un modèle — ou collez plusieurs lignes",
  "vs.make.add": "Ajouter",
  "vs.make.remove": "Retirer {name}",
  "vs.make.noModels": "Aucun modèle pour l’instant.",
  "vs.make.modelsMax": "300 modèles au plus.",
  "vs.make.activeSwitch": "Active — proposée dans la fiche du véhicule",
  "vs.make.deleteConsequence": "Les véhicules enregistrés avec elle gardent leur marque et leur modèle ; elle n’est plus proposée dans la fiche du véhicule.",
  "vs.make.starterDone": "Liste courante ajoutée, {n} nouvelle(s) marque(s) — rien de ce qui existait n’a été modifié",
  "vs.make.choose": "Choisir une marque",
  "vs.make.chooseModel": "Choisir un modèle",
  "vs.make.offList": "(hors liste)",
  "vs.make.none": "Aucune marque dans la liste pour l’instant.",
  "vs.make.addSome": "Ajouter des marques et modèles"
};

export const pt: Lang = {
  "vs.cat.tab.makes": "Marcas e modelos",
  "vs.cat.intro.makes": "As marcas e os seus modelos propostos na ficha do veículo.",
  "vs.cat.add.makes": "Adicionar uma marca",
  "vs.make.models": "Modelos",
  "vs.make.modelCount": "{n} modelo(s)",
  "vs.make.modelPlaceholder": "Um modelo — ou cole várias linhas",
  "vs.make.add": "Adicionar",
  "vs.make.remove": "Remover {name}",
  "vs.make.noModels": "Ainda nenhum modelo.",
  "vs.make.modelsMax": "300 modelos no máximo.",
  "vs.make.activeSwitch": "Ativa — proposta na ficha do veículo",
  "vs.make.deleteConsequence": "Os veículos guardados com ela mantêm a marca e o modelo; deixa de ser proposta na ficha do veículo.",
  "vs.make.starterDone": "Lista comum adicionada, {n} nova(s) marca(s) — nada do que já existia foi alterado",
  "vs.make.choose": "Escolher uma marca",
  "vs.make.chooseModel": "Escolher um modelo",
  "vs.make.offList": "(fora da lista)",
  "vs.make.none": "Ainda nenhuma marca na lista.",
  "vs.make.addSome": "Adicionar marcas e modelos"
};

export const es: Lang = {
  "vs.cat.tab.makes": "Marcas y modelos",
  "vs.cat.intro.makes": "Las marcas y sus modelos que se ofrecen en la ficha del vehículo.",
  "vs.cat.add.makes": "Añadir una marca",
  "vs.make.models": "Modelos",
  "vs.make.modelCount": "{n} modelo(s)",
  "vs.make.modelPlaceholder": "Un modelo — o pegue varias líneas",
  "vs.make.add": "Añadir",
  "vs.make.remove": "Quitar {name}",
  "vs.make.noModels": "Aún no hay modelos.",
  "vs.make.modelsMax": "300 modelos como máximo.",
  "vs.make.activeSwitch": "Activa — se ofrece en la ficha del vehículo",
  "vs.make.deleteConsequence": "Los vehículos guardados con ella conservan su marca y modelo; deja de ofrecerse en la ficha del vehículo.",
  "vs.make.starterDone": "Lista común añadida, {n} marca(s) nueva(s) — no se cambió nada de lo que ya existía",
  "vs.make.choose": "Elegir una marca",
  "vs.make.chooseModel": "Elegir un modelo",
  "vs.make.offList": "(fuera de la lista)",
  "vs.make.none": "Aún no hay marcas en la lista.",
  "vs.make.addSome": "Añadir marcas y modelos"
};

export const zh: Lang = {
  "vs.cat.tab.makes": "品牌与车型",
  "vs.cat.intro.makes": "车辆表单中可选的品牌及其车型。",
  "vs.cat.add.makes": "添加品牌",
  "vs.make.models": "车型",
  "vs.make.modelCount": "{n} 个车型",
  "vs.make.modelPlaceholder": "一个车型——或粘贴多行",
  "vs.make.add": "添加",
  "vs.make.remove": "移除 {name}",
  "vs.make.noModels": "暂无车型。",
  "vs.make.modelsMax": "最多 300 个车型。",
  "vs.make.activeSwitch": "启用——在车辆表单中提供",
  "vs.make.deleteConsequence": "已用此品牌保存的车辆保留其品牌和车型；车辆表单中将不再提供该品牌。",
  "vs.make.starterDone": "已添加常用列表，新增 {n} 个品牌——已有内容均未更改",
  "vs.make.choose": "选择品牌",
  "vs.make.chooseModel": "选择车型",
  "vs.make.offList": "（不在列表中）",
  "vs.make.none": "列表中还没有品牌。",
  "vs.make.addSome": "添加品牌和车型"
};

export const ar: Lang = {
  "vs.cat.tab.makes": "الماركات والطرازات",
  "vs.cat.intro.makes": "الماركات وطرازاتها المعروضة في استمارة السيارة.",
  "vs.cat.add.makes": "إضافة ماركة",
  "vs.make.models": "الطرازات",
  "vs.make.modelCount": "{n} طراز",
  "vs.make.modelPlaceholder": "طراز — أو الصق عدة أسطر",
  "vs.make.add": "إضافة",
  "vs.make.remove": "إزالة {name}",
  "vs.make.noModels": "لا يوجد طراز بعد.",
  "vs.make.modelsMax": "300 طراز كحد أقصى.",
  "vs.make.activeSwitch": "مفعّلة — معروضة في استمارة السيارة",
  "vs.make.deleteConsequence": "تحتفظ السيارات المحفوظة بها بماركتها وطرازها؛ ولن تُعرض بعد الآن في استمارة السيارة.",
  "vs.make.starterDone": "أُضيفت القائمة الشائعة، {n} ماركة جديدة — لم يتغير شيء مما كان موجوداً",
  "vs.make.choose": "اختر ماركة",
  "vs.make.chooseModel": "اختر طرازاً",
  "vs.make.offList": "(خارج القائمة)",
  "vs.make.none": "لا توجد ماركة في القائمة بعد.",
  "vs.make.addSome": "إضافة ماركات وطرازات"
};

export const ru: Lang = {
  "vs.cat.tab.makes": "Марки и модели",
  "vs.cat.intro.makes": "Марки и их модели, предлагаемые в карточке автомобиля.",
  "vs.cat.add.makes": "Добавить марку",
  "vs.make.models": "Модели",
  "vs.make.modelCount": "Моделей: {n}",
  "vs.make.modelPlaceholder": "Модель — или вставьте несколько строк",
  "vs.make.add": "Добавить",
  "vs.make.remove": "Убрать {name}",
  "vs.make.noModels": "Моделей пока нет.",
  "vs.make.modelsMax": "Не более 300 моделей.",
  "vs.make.activeSwitch": "Активна — предлагается в карточке автомобиля",
  "vs.make.deleteConsequence": "Автомобили, сохранённые с ней, сохраняют свою марку и модель; в карточке автомобиля она больше не предлагается.",
  "vs.make.starterDone": "Общий список добавлен, новых марок: {n} — ничего из существующего не изменено",
  "vs.make.choose": "Выбрать марку",
  "vs.make.chooseModel": "Выбрать модель",
  "vs.make.offList": "(вне списка)",
  "vs.make.none": "В списке пока нет марок.",
  "vs.make.addSome": "Добавить марки и модели"
};
