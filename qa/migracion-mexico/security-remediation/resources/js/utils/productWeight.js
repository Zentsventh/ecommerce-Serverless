/** Reconcile structured weight with description and technical specifications. */
export function getWeightPresentation(structuredWeight, description = '', specs = []) {
    const hasStructured =
        structuredWeight !== null &&
        structuredWeight !== undefined &&
        String(structuredWeight).trim() !== '' &&
        Number(structuredWeight) > 0;
    const main = hasStructured ? Number(structuredWeight) : null;

    const parse = (value) => {
        const match = String(value ?? '').match(/(\d+(?:[.,]\d+)?)\s*(kg|kilogramos?|g|gr|gramos?)\b/i);
        if (!match) return null;
        const amount = Number(match[1].replace(',', '.'));
        if (!Number.isFinite(amount) || amount <= 0) return null;
        return /^(?:g|gr|gramos?)$/i.test(match[2]) ? amount / 1000 : amount;
    };

    const weightKeyRegex = /^peso(?:\s+(?:del\s+producto|del\s+equipo|aproximado|aprox\.?|neto|bruto))?$/i;
    const linePattern = /^(\s*(?:[•*-]\s*)?peso(?:\s+(?:del\s+producto|del\s+equipo|aproximado|aprox\.?|neto|bruto))?(?:\s*:|\s{2,}))\s*([^\n]+)$/gim;

    const textValues = [...String(description).matchAll(linePattern)]
        .map((match) => parse(match[2]))
        .filter((v) => v !== null);

    const specValues = [];
    for (const spec of specs) {
        if (weightKeyRegex.test(String(spec?.nombre ?? '').trim())) {
            const parsed = parse(spec.valor);
            if (parsed !== null) specValues.push(parsed);
        }
    }

    const allMentioned = [...textValues, ...specValues];
    const internalMismatch =
        allMentioned.length > 1 &&
        allMentioned.some((val) => Math.abs(val - allMentioned[0]) > 0.02);

    const conflict =
        internalMismatch ||
        (main !== null && allMentioned.some((value) => Math.abs(value - main) > 0.02));

    const resolvedWeight = conflict
        ? null
        : main !== null
          ? main
          : allMentioned.length > 0
            ? allMentioned[0]
            : null;

    return {
        conflict,
        resolvedWeight,
        description: conflict
            ? String(description).replace(linePattern, (_, prefix) =>
                  prefix.trim().endsWith(':') ? `${prefix} Por confirmar` : `${prefix.trim()}: Por confirmar`
              )
            : description,
        specs: conflict
            ? specs.map((spec) =>
                  weightKeyRegex.test(String(spec?.nombre ?? '').trim())
                      ? { ...spec, valor: 'Por confirmar' }
                      : spec
              )
            : specs,
    };
}
