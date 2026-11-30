import type { Component } from 'solid-js';
import { Icons } from '../../shared/ui';
import ItemMenu from '../../shared/ui/ItemMenu';
import { PRIORITY_ORDER, priorityColor, priorityLabel } from '../../shared/ui/PriorityDot';
import type { Priority } from '../../shared/types';

const Mark: Component<{ priority: Priority }> = (props) => (
  <span aria-hidden="true" class="flex-none rounded-sm" style={{ width: '8px', height: '8px', background: priorityColor(props.priority) }} />
);

/** The item's priority as one control, drawn as everywhere else: its colour mark and its name. */
const PriorityMenu: Component<{ priority: Priority; onChange: (priority: Priority) => void }> = (props) => (
  <ItemMenu
    buttonLabel={`Priority: ${priorityLabel(props.priority)}. Change priority`}
    menuLabel="Priority"
    align="left"
    label={
      <>
        <Mark priority={props.priority} />
        <span data-testid="item-priority">{priorityLabel(props.priority)}</span>
      </>
    }
    icon={<Icons.IconChevronDown size={14} />}
    entries={PRIORITY_ORDER.map((p) => ({
      label: priorityLabel(p),
      current: p === props.priority,
      leading: <Mark priority={p} />,
      onSelect: () => {
        if (p !== props.priority) props.onChange(p);
      },
    }))}
  />
);

export default PriorityMenu;
