import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
async function readJsonFile(filePath, fallback) {
    try {
        const raw = await readFile(filePath, 'utf8');
        return JSON.parse(raw);
    }
    catch (err) {
        if (fallback !== undefined && err.code === 'ENOENT') {
            return fallback;
        }
        throw new Error(`Failed to read JSON file ${filePath}: ${err.message}`);
    }
}
async function listJsonFiles(dirPath) {
    try {
        const entries = await readdir(dirPath, { withFileTypes: true });
        return entries
            .filter((e) => e.isFile() && e.name.endsWith('.json'))
            .map((e) => e.name)
            .sort();
    }
    catch (err) {
        if (err.code === 'ENOENT') {
            return [];
        }
        throw err;
    }
}
/**
 * Load a GlyphPress CMS project from a project root directory containing `content/`.
 */
export async function loadProject(projectRoot) {
    const contentDir = path.join(projectRoot, 'content');
    const [site, categories, menus, modules, articles] = await Promise.all([
        readJsonFile(path.join(contentDir, 'site.json')),
        readJsonFile(path.join(contentDir, 'categories.json'), []),
        readJsonFile(path.join(contentDir, 'menus.json'), []),
        readJsonFile(path.join(contentDir, 'modules.json'), []),
        readJsonFile(path.join(contentDir, 'articles.json'), []),
    ]);
    const schemasDir = path.join(contentDir, 'schemas');
    const schemaFiles = await listJsonFiles(schemasDir);
    const schemas = {};
    for (const file of schemaFiles) {
        const schema = await readJsonFile(path.join(schemasDir, file));
        const name = schema.name || file.replace(/\.schema\.json$|\.json$/, '');
        schemas[name] = { ...schema, name };
    }
    const collectionsDir = path.join(contentDir, 'collections');
    const collectionFiles = await listJsonFiles(collectionsDir);
    const collections = {};
    for (const file of collectionFiles) {
        const name = file.replace(/\.json$/, '');
        collections[name] = await readJsonFile(path.join(collectionsDir, file), []);
    }
    return {
        site,
        categories,
        menus,
        modules,
        articles,
        schemas,
        collections,
    };
}
