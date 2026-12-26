const VALID_STRATA = new Set(['cyan', 'purple', 'green', 'amber', 'gray']);
const VALID_POSITIONS = new Set(['top', 'main', 'sidebar', 'footer', 'spatial-hud']);
const VALID_MODULE_TYPES = new Set(['hero', 'stats', 'markdown', 'giscus', 'collection-grid']);
function pushError(issues, code, path, message) {
    issues.push({ severity: 'error', code, path, message });
}
function pushWarning(issues, code, path, message) {
    issues.push({ severity: 'warning', code, path, message });
}
function validateFieldValue(value, field, path, categoryIds, requireCategoryRefs, issues) {
    if (value === undefined || value === null || value === '') {
        if (field.required) {
            pushError(issues, 'FIELD_REQUIRED', path, `Missing required field`);
        }
        return;
    }
    switch (field.type) {
        case 'string': {
            if (typeof value !== 'string') {
                pushError(issues, 'FIELD_TYPE', path, `Expected string, got ${typeof value}`);
                return;
            }
            if (field.minLength !== undefined && value.length < field.minLength) {
                pushError(issues, 'FIELD_MIN_LENGTH', path, `String shorter than ${field.minLength}`);
            }
            if (field.maxLength !== undefined && value.length > field.maxLength) {
                pushError(issues, 'FIELD_MAX_LENGTH', path, `String longer than ${field.maxLength}`);
            }
            if (field.pattern !== undefined) {
                const re = new RegExp(field.pattern);
                if (!re.test(value)) {
                    pushError(issues, 'FIELD_PATTERN', path, `Value "${value}" does not match /${field.pattern}/`);
                }
            }
            if (field.role === 'category' && requireCategoryRefs && !categoryIds.has(value)) {
                pushError(issues, 'UNKNOWN_CATEGORY', path, `Unknown category id "${value}"`);
            }
            break;
        }
        case 'integer':
        case 'number': {
            if (typeof value !== 'number' || !Number.isFinite(value)) {
                pushError(issues, 'FIELD_TYPE', path, `Expected ${field.type}, got ${typeof value}`);
                return;
            }
            if (field.type === 'integer' && !Number.isInteger(value)) {
                pushError(issues, 'FIELD_INTEGER', path, `Expected integer, got ${value}`);
            }
            if (field.min !== undefined && value < field.min) {
                pushError(issues, 'FIELD_MIN', path, `Value ${value} is below minimum ${field.min}`);
            }
            if (field.max !== undefined && value > field.max) {
                pushError(issues, 'FIELD_MAX', path, `Value ${value} exceeds maximum ${field.max}`);
            }
            break;
        }
        case 'boolean': {
            if (typeof value !== 'boolean') {
                pushError(issues, 'FIELD_TYPE', path, `Expected boolean, got ${typeof value}`);
            }
            break;
        }
        case 'enum': {
            if (typeof value !== 'string' || !field.values?.includes(value)) {
                pushError(issues, 'FIELD_ENUM', path, `Value "${String(value)}" not in allowed set [${(field.values ?? []).join(', ')}]`);
            }
            break;
        }
        case 'string[]': {
            if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) {
                pushError(issues, 'FIELD_TYPE', path, `Expected string[]`);
            }
            break;
        }
    }
}
function scanStringsForPolicy(value, path, rules, issues) {
    if (typeof value === 'string') {
        for (const rule of rules) {
            rule.regex.lastIndex = 0;
            const match = rule.regex.exec(value);
            if (match) {
                pushError(issues, `POLICY_${rule.id.toUpperCase()}`, path, `Policy violation (${rule.id}): matched "${match[0]}" — ${rule.description}`);
            }
        }
        return;
    }
    if (Array.isArray(value)) {
        value.forEach((item, idx) => scanStringsForPolicy(item, `${path}[${idx}]`, rules, issues));
        return;
    }
    if (value && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) {
            scanStringsForPolicy(v, `${path}.${k}`, rules, issues);
        }
    }
}
/**
 * Pure validator for an entire GlyphPress CMS project.
 * Enforces structural integrity, schema conformance, and custom Content Policies
 * (such as the Two-Ledger Law).
 */
export function validateProject(project) {
    const issues = [];
    const requireCatRefs = project.site.policies?.requireValidCategoryRefs !== false;
    // 1. Site config
    if (!project.site.title?.trim()) {
        pushError(issues, 'SITE_TITLE_MISSING', 'site.title', 'Site title is required');
    }
    if (!project.site.tagline?.trim()) {
        pushWarning(issues, 'SITE_TAGLINE_EMPTY', 'site.tagline', 'Site tagline is empty');
    }
    // 2. Categories
    const categoryIds = new Set();
    project.categories.forEach((cat, idx) => {
        const p = `categories[${idx}]`;
        if (!cat.id?.trim()) {
            pushError(issues, 'CATEGORY_ID_MISSING', `${p}.id`, 'Category id is required');
        }
        else if (categoryIds.has(cat.id)) {
            pushError(issues, 'DUPLICATE_ID', `${p}.id`, `Duplicate category id "${cat.id}"`);
        }
        else {
            categoryIds.add(cat.id);
        }
        if (!cat.title?.trim()) {
            pushError(issues, 'CATEGORY_TITLE_MISSING', `${p}.title`, 'Category title is required');
        }
        if (!VALID_STRATA.has(cat.stratum)) {
            pushError(issues, 'INVALID_STRATUM', `${p}.stratum`, `Invalid stratum "${String(cat.stratum)}"; expected cyan|purple|green|amber|gray`);
        }
    });
    // 3. Menus
    const menuIds = new Set();
    project.menus.forEach((menu, idx) => {
        const p = `menus[${idx}]`;
        if (!menu.id?.trim()) {
            pushError(issues, 'MENU_ID_MISSING', `${p}.id`, 'Menu id is required');
        }
        else if (menuIds.has(menu.id)) {
            pushError(issues, 'DUPLICATE_ID', `${p}.id`, `Duplicate menu id "${menu.id}"`);
        }
        else {
            menuIds.add(menu.id);
        }
        menu.items.forEach((item, iIdx) => {
            if (!item.label?.trim() || !item.href?.trim()) {
                pushError(issues, 'MENU_ITEM_INVALID', `${p}.items[${iIdx}]`, 'Menu item needs label and href');
            }
        });
    });
    // 4. Modules
    const moduleIds = new Set();
    project.modules.forEach((mod, idx) => {
        const p = `modules[${idx}]`;
        if (!mod.id?.trim()) {
            pushError(issues, 'MODULE_ID_MISSING', `${p}.id`, 'Module id is required');
        }
        else if (moduleIds.has(mod.id)) {
            pushError(issues, 'DUPLICATE_ID', `${p}.id`, `Duplicate module id "${mod.id}"`);
        }
        else {
            moduleIds.add(mod.id);
        }
        if (!VALID_MODULE_TYPES.has(mod.type)) {
            pushError(issues, 'INVALID_MODULE_TYPE', `${p}.type`, `Invalid module type "${String(mod.type)}"`);
        }
        if (!VALID_POSITIONS.has(mod.position)) {
            pushError(issues, 'INVALID_POSITION', `${p}.position`, `Invalid module position "${String(mod.position)}"`);
        }
    });
    // 5. Articles
    const articleIds = new Set();
    const articleSlugs = new Set();
    project.articles.forEach((art, idx) => {
        const p = `articles[${idx}]`;
        if (!art.id?.trim()) {
            pushError(issues, 'ARTICLE_ID_MISSING', `${p}.id`, 'Article id is required');
        }
        else if (articleIds.has(art.id)) {
            pushError(issues, 'DUPLICATE_ID', `${p}.id`, `Duplicate article id "${art.id}"`);
        }
        else {
            articleIds.add(art.id);
        }
        if (!art.slug?.trim()) {
            pushError(issues, 'ARTICLE_SLUG_MISSING', `${p}.slug`, 'Article slug is required');
        }
        else if (articleSlugs.has(art.slug)) {
            pushError(issues, 'DUPLICATE_SLUG', `${p}.slug`, `Duplicate article slug "${art.slug}"`);
        }
        else {
            articleSlugs.add(art.slug);
        }
        if (!art.title?.trim()) {
            pushError(issues, 'ARTICLE_TITLE_MISSING', `${p}.title`, 'Article title is required');
        }
        if (requireCatRefs && !categoryIds.has(art.category)) {
            pushError(issues, 'UNKNOWN_CATEGORY', `${p}.category`, `Unknown category "${art.category}"`);
        }
    });
    // 6. Custom Collections against Schemas
    for (const [colName, records] of Object.entries(project.collections)) {
        const schema = project.schemas[colName];
        if (!schema) {
            pushError(issues, 'SCHEMA_MISSING', `collections.${colName}`, `Collection "${colName}" has no matching schema in schemas/${colName}.schema.json`);
            continue;
        }
        const seenIds = new Set();
        records.forEach((rec, idx) => {
            const p = `collections.${colName}[${idx}]`;
            const rawId = rec[schema.idField];
            if (typeof rawId !== 'string' || !rawId.trim()) {
                pushError(issues, 'RECORD_ID_MISSING', `${p}.${schema.idField}`, `Missing string id field "${schema.idField}"`);
            }
            else if (seenIds.has(rawId)) {
                pushError(issues, 'DUPLICATE_ID', `${p}.${schema.idField}`, `Duplicate id "${rawId}" in ${colName}`);
            }
            else {
                seenIds.add(rawId);
            }
            for (const [fieldName, fieldSchema] of Object.entries(schema.fields)) {
                validateFieldValue(rec[fieldName], fieldSchema, `${p}.${fieldName}`, categoryIds, requireCatRefs, issues);
            }
        });
    }
    // 7. Content Policy Rules (e.g. Two-Ledger Law)
    const vocabRules = (project.site.policies?.bannedVocabulary ?? []).map((rule) => ({
        id: rule.id,
        description: rule.description,
        regex: new RegExp(rule.pattern, rule.flags ?? 'i'),
    }));
    if (vocabRules.length > 0) {
        scanStringsForPolicy(project.categories, 'categories', vocabRules, issues);
        scanStringsForPolicy(project.menus, 'menus', vocabRules, issues);
        scanStringsForPolicy(project.modules, 'modules', vocabRules, issues);
        scanStringsForPolicy(project.articles, 'articles', vocabRules, issues);
        scanStringsForPolicy(project.collections, 'collections', vocabRules, issues);
    }
    const errors = issues.filter((i) => i.severity === 'error');
    const warnings = issues.filter((i) => i.severity === 'warning');
    return { valid: errors.length === 0, errors, warnings };
}
