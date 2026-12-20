import type { Membership } from '@kvnann/gastroflow-contracts';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { space, text } from '@/theme';

/** One button per active store, shown only for people who work in several stores. */
export function StoreChoice({
  label,
  stores,
  value,
  onChange,
}: {
  label: string;
  stores: Membership['stores'];
  value: string;
  onChange: (storeId: string) => void;
}) {
  const active = stores.filter((store) => store.status === 'active');
  if (active.length < 2) return null;
  return (
    <View style={styles.field}>
      <Text style={text.label}>{label}</Text>
      {active.map((store) => (
        <Button
          key={store.id}
          label={store.name}
          variant="secondary"
          selected={store.id === value}
          onPress={() => {
            onChange(store.id);
          }}
          testID={`store-choice-${store.id}`}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: space[2] } });
