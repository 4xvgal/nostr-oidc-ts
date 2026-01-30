import { Select as SelectPrimitive } from 'bits-ui';

import Root from './select.svelte';
import Content from './select-content.svelte';
import Item from './select-item.svelte';
import Trigger from './select-trigger.svelte';
import Value from './select-value.svelte';
import Label from './select-label.svelte';
import Separator from './select-separator.svelte';

const Group = SelectPrimitive.Group;

export {
	Root,
	Content,
	Item,
	Trigger,
	Value,
	Label,
	Separator,
	Group,
	Root as Select,
	Content as SelectContent,
	Item as SelectItem,
	Trigger as SelectTrigger,
	Value as SelectValue,
	Label as SelectLabel,
	Separator as SelectSeparator,
	Group as SelectGroup
};
