import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DropdownMenu, type Anchor, type MenuSection } from '@/components/dropdown-menu';

export interface AssignableMember {
  memberId: string;
  name: string;
}

/** Quick actions for a long-pressed shift: details, mark as open, assign to someone else. */
export function ShiftActionsMenu({
  anchor,
  summary,
  assigned,
  members,
  onDetails,
  onMarkOpen,
  onAssign,
  onClose,
}: {
  /** The pressed card; the menu is hidden while this is null. */
  anchor: Anchor | null;
  /** Who and when, shown at the top of the menu. */
  summary: string;
  assigned: boolean;
  members: readonly AssignableMember[];
  onDetails: () => void;
  onMarkOpen: () => void;
  onAssign: (member: AssignableMember) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation(['app']);
  const [choosing, setChoosing] = useState(false);
  // Every newly opened shift starts on the action list, not on the member list.
  const [shownFor, setShownFor] = useState(anchor);
  if (anchor !== shownFor) {
    setShownFor(anchor);
    setChoosing(false);
  }

  const sections: MenuSection[] = choosing
    ? [
        {
          key: 'members',
          title: t('app:shifts.actions.chooseMember'),
          items:
            members.length === 0
              ? [{ key: 'none', label: t('app:shifts.actions.noMembers'), onPress: onClose }]
              : members.map((member) => ({
                  key: member.memberId,
                  label: member.name,
                  onPress: () => {
                    onAssign(member);
                  },
                  testID: `shift-assign-${member.memberId}`,
                })),
        },
      ]
    : [
        {
          key: 'actions',
          items: [
            {
              key: 'details',
              label: t('app:shifts.actions.details'),
              onPress: onDetails,
              testID: 'shift-action-details',
            },
            ...(assigned
              ? [
                  {
                    key: 'open',
                    label: t('app:shifts.actions.markOpen'),
                    onPress: onMarkOpen,
                    testID: 'shift-action-mark-open',
                  },
                ]
              : []),
            {
              key: 'assign',
              label: t('app:shifts.actions.assign'),
              onPress: () => {
                setChoosing(true);
              },
              testID: 'shift-action-assign',
            },
          ],
        },
      ];

  return (
    <DropdownMenu
      anchor={anchor}
      title={summary}
      sections={sections}
      onClose={onClose}
      testID="shift-actions"
    />
  );
}
