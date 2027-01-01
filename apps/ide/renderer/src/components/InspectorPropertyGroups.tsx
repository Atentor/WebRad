import { Fragment, type ReactElement } from 'react';
import type { ComponentPropertyDefinition } from '@webrad/component-registry';
import type { InspectorPropertySection } from './inspector-sections';
import type { useInspectorView } from './useInspectorView';

export function InspectorPropertyGroups({
  category,
  view,
  openEvent,
  children,
}: {
  readonly category: InspectorPropertySection;
  readonly view: ReturnType<typeof useInspectorView>;
  readonly openEvent?: (event: string) => void;
  readonly children: (property: ComponentPropertyDefinition) => ReactElement;
}): ReactElement {
  const { groups, name } = category;
  const picker = !view.query.trim() && groups[0]?.items[0]?.inspectorGroupPicker;
  const active = groups.find((group) => group.name === view.groupFor(name)) ?? groups[0];
  return (
    <>
      {picker && (
        <label className="wr-inspector-group-picker">
          {picker}
          <select
            className="wr-inspector-select"
            value={active?.name}
            onChange={(event) => view.chooseGroup(name, event.currentTarget.value)}
          >
            {groups.map((group) => (
              <option key={group.name} value={group.name}>
                {group.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {groups.map((group) =>
        picker && group !== active ? null : (
          <div className="wr-inspector-property-group" key={group.name}>
            {group.name && !picker && <div className="wr-inspector-group-title">{group.name}</div>}
            <div className="wr-inspector-category-fields">
              {group.items.map((property) => (
                <Fragment key={`${property.source ?? 'props'}:${property.name}`}>
                  {children(property)}
                  {property.inspectorEventHelp && openEvent && (
                    <div className="wr-inspector-event-help">
                      <span>{property.inspectorEventHelp.text}</span>
                      {property.inspectorEventHelp.events.map((event) => (
                        <button key={event} type="button" onClick={() => openEvent(event)}>
                          {event}
                        </button>
                      ))}
                    </div>
                  )}
                </Fragment>
              ))}
            </div>
          </div>
        ),
      )}
    </>
  );
}
