import React, { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, Text, TextInput, View } from "react-native";

import { COUNTRIES, COUNTRY_BY_ISO, DEFAULT_COUNTRY, composePhone, countryOfTyped, flagEmoji, parsePhone, type Country } from "@/screens/leads/lib/countries";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Field, Icon, SearchBar, Sheet, T } from "@/ui";

interface PhoneFieldProps {
  label: string;
  required?: boolean;
  hint?: string;
  /** The full international number ("+8801712345678"), or "" */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

/**
 * The website's phone input: a country code picker beside the number. Whatever is typed (01712…, 1712…,
 * +880 1712…) is reported as one full international number, which is what the lead routes store.
 */
export function PhoneField({ label, required, hint, value, onChange, placeholder }: PhoneFieldProps) {
  const { c } = useTheme();
  const [iso, setIso] = useState(() => parsePhone(value).iso);
  const [typed, setTyped] = useState(() => parsePhone(value).national);
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // What this field last reported, to tell its own changes from the form loading another number
  const reported = useRef(value);

  useEffect(() => {
    if (value === reported.current) return;
    reported.current = value;
    const parsed = parsePhone(value);
    setIso(parsed.iso);
    setTyped(parsed.national);
  }, [value]);

  const report = (nextIso: string, nextTyped: string) => {
    const full = composePhone(nextIso, nextTyped);
    reported.current = full;
    onChange(full);
  };

  const onType = (next: string) => {
    setTyped(next);
    // Typing a "+…" number picks its country
    const nextIso = countryOfTyped(next) ?? iso;
    if (nextIso !== iso) setIso(nextIso);
    report(nextIso, next);
  };

  const pick = (country: Country) => {
    setIso(country.iso);
    report(country.iso, typed);
    setOpen(false);
    setQuery("");
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter((country) => country.name.toLowerCase().includes(q) || country.iso.toLowerCase().includes(q) || `+${country.dial}`.includes(q));
  }, [query]);

  // iso "" = a stored number whose country could not be read (mostly older leads saved without "+"): it is kept
  // as stored until a country is picked, rather than shown (and saved) as a Bangladeshi number
  const country = iso ? (COUNTRY_BY_ISO.get(iso) ?? COUNTRY_BY_ISO.get(DEFAULT_COUNTRY)) : null;

  return (
    <Field label={label} required={required} hint={country ? hint : "This number's country is not known. Pick it before changing the number."}>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 46, borderRadius: radius.md, borderWidth: 1, borderColor: focused ? c.primary : c.borderStrong, backgroundColor: c.inputBg, overflow: "hidden" }}>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={country ? `Country code +${country.dial}, change country` : "Country code not known, choose country"}
          android_ripple={{ color: c.border }}
          style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "stretch", paddingHorizontal: 12, borderRightWidth: 1, borderRightColor: c.border }}
        >
          {country ? <Text style={{ fontSize: 17 }}>{flagEmoji(country.iso)}</Text> : <Icon name="globe" size={16} color={c.textFaint} />}
          <T variant="mono" color={country ? "primary" : "faint"}>
            {country ? `+${country.dial}` : "+?"}
          </T>
          <Icon name="chevron-down" size={14} color={c.textFaint} />
        </Pressable>
        <TextInput
          value={typed}
          onChangeText={onType}
          placeholder={placeholder}
          placeholderTextColor={c.placeholder}
          keyboardType="phone-pad"
          autoComplete="tel"
          maxLength={24}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
          style={{ flex: 1, color: c.text, fontSize: 15, letterSpacing: 0.4, paddingHorizontal: 12, paddingVertical: 10 }}
        />
      </View>

      <Sheet
        visible={open}
        onClose={() => {
          setOpen(false);
          setQuery("");
        }}
        title="Country code"
        scroll={false}
        full
      >
        <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
          <SearchBar value={query} onChangeText={setQuery} placeholder="Search country or dial code..." />
        </View>
        <FlatList
          data={visible}
          keyExtractor={(item) => item.iso}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={16}
          contentContainerStyle={{ padding: 8 }}
          ListEmptyComponent={
            <T color="muted" center style={{ padding: 24 }}>
              No country found
            </T>
          }
          renderItem={({ item }) => {
            const selected = item.iso === iso;
            return (
              <Pressable
                onPress={() => pick(item)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                android_ripple={{ color: c.border }}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 46, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: selected ? c.primarySoft : "transparent" }}
              >
                <Text style={{ fontSize: 19 }}>{flagEmoji(item.iso)}</Text>
                <T variant="bodyStrong" color={selected ? "primary" : "text"} numberOfLines={1} style={{ flex: 1 }}>
                  {item.name}
                </T>
                <T variant="mono" color="muted">
                  +{item.dial}
                </T>
                {selected ? <Icon name="check" size={17} color={c.primary} /> : null}
              </Pressable>
            );
          }}
        />
      </Sheet>
    </Field>
  );
}
