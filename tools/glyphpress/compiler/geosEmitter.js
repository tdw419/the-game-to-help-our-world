import { createHash } from 'node:crypto';
import { d2xy, minHilbertOrder, STRATUM_BASE_RGBA, stratumToRgba } from "../core/hilbert.js";
function sha256Hex(payload) {
    const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return createHash('sha256').update(text).digest('hex');
}
function findFieldByRole(schema, role) {
    for (const [name, def] of Object.entries(schema.fields)) {
        if (def.role === role)
            return name;
    }
    return undefined;
}
/**
 * Compile a validated GlyphPress project into a deterministic Geometry OS
 * `pixel_page_spec.json` with Hilbert-ordered spatial tiles and VCC SHA-256 hashes.
 */
export function buildPixelPageSpec(project, generatedAt = new Date().toISOString(), portalFileName = 'index.html') {
    const catMap = new Map();
    const sortedCategories = [...project.categories].sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.id.localeCompare(b.id));
    for (const cat of sortedCategories) {
        catMap.set(cat.id, cat);
    }
    const rawTiles = [];
    // Group content by category so Hilbert curve preserves semantic spatial locality!
    for (const cat of sortedCategories) {
        rawTiles.push({
            kind: 'category',
            id: cat.id,
            title: cat.title,
            category: cat.id,
            stratum: cat.stratum,
            weight: 1.0,
            href: `categories/${cat.id}.html`,
            meta: { icon: cat.icon ?? '', description: cat.description ?? '' },
        });
        // Published articles in this category
        const catArticles = project.articles
            .filter((a) => a.status === 'published' && a.category === cat.id)
            .sort((a, b) => a.id.localeCompare(b.id));
        for (const art of catArticles) {
            const weight = Math.min(1, Math.max(0.25, art.body.length / 2000));
            rawTiles.push({
                kind: 'article',
                id: art.id,
                title: art.title,
                category: cat.id,
                stratum: cat.stratum,
                weight: Number(weight.toFixed(3)),
                href: `articles/${art.slug}.html`,
                meta: { slug: art.slug, tags: art.tags ?? [], updatedAt: art.updatedAt },
            });
        }
        // Collection records belonging to this category
        for (const colName of Object.keys(project.collections).sort()) {
            const schema = project.schemas[colName];
            const records = project.collections[colName] ?? [];
            if (!schema)
                continue;
            const titleField = findFieldByRole(schema, 'title') ?? schema.idField;
            const catField = findFieldByRole(schema, 'category');
            const weightField = findFieldByRole(schema, 'weight');
            const weightMax = weightField ? (schema.fields[weightField]?.max ?? 100) : 100;
            const matching = records.filter((r) => catField ? String(r[catField] ?? '') === cat.id : false);
            for (const rec of matching) {
                const id = String(rec[schema.idField]);
                const title = String(rec[titleField] ?? id);
                const rawWeight = weightField && typeof rec[weightField] === 'number'
                    ? rec[weightField] / Math.max(1, weightMax)
                    : 0.7;
                rawTiles.push({
                    kind: 'collection-item',
                    collection: colName,
                    id,
                    title,
                    category: cat.id,
                    stratum: cat.stratum,
                    weight: Number(Math.min(1, Math.max(0.1, rawWeight)).toFixed(3)),
                    href: `collections/${colName}.html#${id}`,
                    meta: rec,
                });
            }
        }
    }
    // Uncategorized collection records (collections without a category role)
    for (const colName of Object.keys(project.collections).sort()) {
        const schema = project.schemas[colName];
        const records = project.collections[colName] ?? [];
        if (!schema)
            continue;
        const catField = findFieldByRole(schema, 'category');
        if (catField)
            continue;
        const titleField = findFieldByRole(schema, 'title') ?? schema.idField;
        for (const rec of records) {
            const id = String(rec[schema.idField]);
            rawTiles.push({
                kind: 'collection-item',
                collection: colName,
                id,
                title: String(rec[titleField] ?? id),
                category: 'uncategorized',
                stratum: 'gray',
                weight: 0.6,
                href: `collections/${colName}.html#${id}`,
                meta: rec,
            });
        }
    }
    // Enabled modules
    for (const mod of project.modules.filter((m) => m.enabled)) {
        rawTiles.push({
            kind: 'module',
            id: mod.id,
            title: mod.title,
            category: mod.position,
            stratum: mod.position === 'spatial-hud' ? 'cyan' : 'gray',
            weight: 0.5,
            href: `${portalFileName}#mod-${mod.id}`,
            meta: { type: mod.type, position: mod.position },
        });
    }
    const order = minHilbertOrder(rawTiles.length);
    const side = 1 << order;
    const capacity = side * side;
    const strataCounts = {
        cyan: 0,
        purple: 0,
        green: 0,
        amber: 0,
        gray: 0,
    };
    const tiles = rawTiles.map((tile, hilbertIndex) => {
        const { x, y } = d2xy(order, hilbertIndex);
        const rgba = stratumToRgba(tile.stratum, tile.weight);
        strataCounts[tile.stratum]++;
        const sha256 = sha256Hex({
            hilbertIndex,
            x,
            y,
            kind: tile.kind,
            collection: tile.collection,
            id: tile.id,
            title: tile.title,
            category: tile.category,
            rgba,
            meta: tile.meta,
        });
        return {
            hilbertIndex,
            x,
            y,
            kind: tile.kind,
            ...(tile.collection ? { collection: tile.collection } : {}),
            id: tile.id,
            title: tile.title,
            category: tile.category,
            stratum: tile.stratum,
            rgba,
            weight: tile.weight,
            href: tile.href,
            sha256,
            meta: tile.meta,
        };
    });
    const manifestSha256 = sha256Hex(tiles.map((t) => `${t.hilbertIndex}:${t.sha256}`).join('\n'));
    return {
        format: 'geos-pixel-page-spec/v1',
        generator: 'glyphpress',
        generatedAt,
        site: {
            title: project.site.title,
            tagline: project.site.tagline,
            ...(project.site.repo ? { repo: project.site.repo } : {}),
        },
        grid: {
            hilbertOrder: order,
            side,
            capacity,
            usedTiles: tiles.length,
        },
        vcc: {
            manifestSha256,
            tileCount: tiles.length,
        },
        strata: {
            cyan: { count: strataCounts.cyan, baseRgba: STRATUM_BASE_RGBA.cyan },
            purple: { count: strataCounts.purple, baseRgba: STRATUM_BASE_RGBA.purple },
            green: { count: strataCounts.green, baseRgba: STRATUM_BASE_RGBA.green },
            amber: { count: strataCounts.amber, baseRgba: STRATUM_BASE_RGBA.amber },
            gray: { count: strataCounts.gray, baseRgba: STRATUM_BASE_RGBA.gray },
        },
        tiles,
    };
}
/**
 * Emit a Geometry OS Glyph Assembly (.glyph) spatial manifest stub
 * describing the Hilbert grid dimensions, tile count, and VCC checksum prefix.
 */
export function buildGlyphManifest(spec) {
    const checksumPrefix = parseInt(spec.vcc.manifestSha256.slice(0, 8), 16) >>> 0;
    const lines = [
        `; GlyphPress Spatial Manifest (.glyph)`,
        `; Site: ${spec.site.title}`,
        `; Grid: ${spec.grid.side}x${spec.grid.side} (Hilbert order ${spec.grid.hilbertOrder})`,
        `; VCC SHA-256: ${spec.vcc.manifestSha256}`,
        ``,
        `:boot_page`,
        `  LDI r0, ${spec.grid.hilbertOrder}        ; Hilbert curve order`,
        `  LDI r1, ${spec.grid.side}        ; Grid side (2^order)`,
        `  LDI r2, ${spec.grid.usedTiles}       ; Active spatial tiles`,
        `  LDI r3, ${checksumPrefix} ; VCC SHA-256 prefix (32-bit)`,
        `  JMP :tile_table`,
        ``,
        `:tile_table`,
    ];
    for (const tile of spec.tiles.slice(0, 64)) {
        const packedRgba = (((tile.rgba[0] & 0xff) << 24) |
            ((tile.rgba[1] & 0xff) << 16) |
            ((tile.rgba[2] & 0xff) << 8) |
            (tile.rgba[3] & 0xff)) >>>
            0;
        lines.push(`  ; [${tile.hilbertIndex}] (${tile.x},${tile.y}) ${tile.kind}:${tile.id} [${tile.stratum}] rgba=0x${packedRgba.toString(16).padStart(8, '0')}`);
    }
    lines.push(`  HALT`);
    return lines.join('\n') + '\n';
}
