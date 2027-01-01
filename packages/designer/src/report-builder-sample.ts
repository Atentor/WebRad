import type { ApiClientSchemaNode, ComponentNode } from '@webrad/project-model';
import {
  reportElementChildren,
  validateReportParameterValue,
  type WebReportElement,
  type WebReportTemplate,
} from '@webrad/runtime/report-template';
import type { ReportDataSnapshot } from '@webrad/runtime/report-pdf';
import { reportApiSource } from './report-builder-data.js';

function sampleValue(node: ApiClientSchemaNode, record = 0): unknown {
  if (node.kind === 'list') {
    const item = node.children[0];
    if (!item) return [];
    // Show alternating rows and spacing, without multiplying every nested list.
    return record
      ? [sampleValue(item, record)]
      : [1, 2, 3].map((index) => sampleValue(item, index));
  }
  if (node.kind === 'object')
    return Object.fromEntries(
      node.children.map((child) => [child.name, sampleValue(child, record)]),
    );
  switch (node.fieldType) {
    case 'integer':
      return record || 1;
    case 'number':
      return record > 1 ? 10.25 * record : 1234.56;
    case 'boolean':
      return true;
    case 'date':
      return '2026-01-15';
    case 'datetime':
      return '2026-01-15T09:30:00';
    case 'null':
      return null;
    default:
      return record ? `${node.name} ${record}` : node.name;
  }
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new Error(`Expected an object for ${label}.`);
  return value as Record<string, unknown>;
}

/** Local fixtures only. Never read saved credentials or issue requests to API operations. */
export function reportSampleSource(
  template: WebReportTemplate,
  components: readonly ComponentNode[],
) {
  const aliases = new Map<string, string>();
  const responses = new Map<string, unknown>();
  const key = (client: string, operation: string): string => JSON.stringify([client, operation]);
  function reference(client: string, operation: string): void {
    const id = key(client, operation);
    if (aliases.has(id)) return;
    const source = reportApiSource(components, client, operation);
    const name = `${source.client?.name ?? client}.${source.operation?.name ?? operation}`;
    aliases.set(id, name);
    const root = source.operation?.responseSchema?.root;
    if (!responses.has(name)) responses.set(name, root ? sampleValue(root) : {});
  }
  function visit(element: WebReportElement): void {
    if (element.type === 'repeater' && (element.source.scope ?? 'api') === 'api')
      reference(element.source.apiClientId, element.source.operationId);
    if ('value' in element && element.value.kind === 'field')
      reference(element.value.apiClientId, element.value.operationId);
    reportElementChildren(element).forEach(visit);
  }
  for (const band of template.bands) band.elements.forEach(visit);
  const defaults = Object.fromEntries(
    template.parameters.map((item) => [item.name, item.defaultValue]),
  );
  return {
    editable: template.parameters.length > 0 || responses.size > 0,
    json: JSON.stringify(
      { parameters: defaults, responses: Object.fromEntries(responses) },
      null,
      2,
    ),
    read(text: string): ReportDataSnapshot {
      const data = record(JSON.parse(text), 'sample data');
      const parameters = record(data.parameters ?? {}, 'parameters');
      const results = record(data.responses ?? {}, 'responses');
      return {
        parameters: Object.fromEntries(
          template.parameters.map((parameter) => [
            parameter.name,
            validateReportParameterValue(
              parameter,
              Object.hasOwn(parameters, parameter.name)
                ? parameters[parameter.name]
                : parameter.defaultValue,
            ),
          ]),
        ),
        operation(client, operation) {
          const name = aliases.get(key(client, operation));
          if (!name || !Object.hasOwn(results, name))
            throw new Error(
              `Provide a sample response for ${name ?? operation} or reset the sample data.`,
            );
          return results[name];
        },
      };
    },
  };
}
