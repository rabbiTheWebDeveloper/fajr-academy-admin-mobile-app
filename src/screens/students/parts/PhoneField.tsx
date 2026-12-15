import React, { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, Text, TextInput, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Field, SearchBar, Sheet, T } from "@/ui";
import { COUNTRIES, countryByCode, countryOfPhone, flagOf } from "@/screens/students/parts/phone";

interface Props {
  label: string;
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
}

/** The national part of a stored number for the box ("+8801712345678" -> "1712345678") */
function nationalOf(value: string, code: string): string {
  const text = (value || "").trim();
  const dial = countryByCode(code).dial;
  if (text.startsWith(`+${dial}`)) return text.slice(dial.length + 1);
  return text;
}

/**
 * The website's PhoneInput: a country (flag and dial code) and the number. It reports the international form
 * ("+8801712345678"); the leading 0 of a local number is dropped, as the website's input does. Typing a "+"
 * first takes the whole international number as typed.
 */
export function PhoneField({ label, required, value, onChange, error, placeholder = "01700 000000" }: Props) {
  const { c } = useTheme();
  const [country, setCountry] = useState(() => countryOfPhone(value));
  const [text, setText] = useState(() => nationalOf(value, countryOfPhone(value)));
  const lastSent = useRef(value);
  const [picking, setPicking] = useState(false);

  // A new value from outside (the form was reset or loaded) replaces what is in the box
  useEffect(() => {
    if (value === lastSent.current) return;
    lastSent.current = value;
    const next = countryOfPhone(value);
    setCountry(next);
    setText(nationalOf(value, next));
  }, [value]);

  const send = (next: string) => {
    lastSent.current = next;
    onChange(next);
  };

  const build = (raw: string, code: string): string => {
    if (raw.trim().startsWith("+")) return `+${raw.replace(/\D/g, "")}`;
    const digits = raw.replace(/\D/g, "").replace(/^0+/, "");
    return digits ? `+${countryByCode(code).dial}${digits}` : "";
  };

  const onText = (raw: string) => {
    setText(raw);
    if (raw.trim().startsWith("+")) {
      const next = build(raw, country);
      const detected = countryOfPhone(next, country);
      if (detected !== country) setCountry(detected);
      send(next);
      return;
    }
    send(build(raw, country));
  };

  const onCountry = (code: string) => {
    setCountry(code);
    if (text.trim() && !text.trim().startsWith("+")) send(build(text, code));
  };

  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\+/, "");
    if (!q) return COUNTRIES;
    return COUNTRIES.filter((item) => item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q) || item.dial.includes(q));
  }, [query]);
  const closePicker = () => {
    setPicking(false);
    setQuery("");
  };
  const current = countryByCode(country);

  return (
    <Field label={label} required={required} error={error}>
      <View style={{ flexDirection: "row", alignItems: "stretch", minHeight: 46, borderRadius: radius.md, borderWidth: 1, borderColor: error ? c.danger : c.borderStrong, backgroundColor: c.inputBg, overflow: "hidden" }}>
        <Pressable
          onPress={() => setPicking(true)}
          accessibilityRole="button"
          accessibilityLabel={`Country code +${current.dial}, change country`}
          style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, borderRightWidth: 1, borderRightColor: c.border, backgroundColor: c.surfaceAlt }}
        >
          <Text style={{ fontSize: 16 }}>{flagOf(current.code)}</Text>
          <Text style={{ color: c.primaryText, fontSize: 13, fontWeight: "700", fontFamily: "monospace" }}>+{current.dial}</Text>
          <Feather name="chevron-down" size={14} color={c.textFaint} />
        </Pressable>
        <TextInput
          value={text}
          onChangeText={onText}
          placeholder={placeholder}
          placeholderTextColor={c.placeholder}
          keyboardType="phone-pad"
          autoComplete="tel"
          style={{ flex: 1, color: c.text, fontSize: 14, paddingHorizontal: 12, paddingVertical: 10, letterSpacing: 0.4 }}
        />
      </View>
      <Sheet visible={picking} onClose={closePicker} title="Country" scroll={false}>
        <View style={{ paddingHorizontal: 18, paddingTop: 12 }}>
          <SearchBar value={query} onChangeText={setQuery} placeholder="Search country or dial code" />
        </View>
        <FlatList
          data={visible}
          keyExtractor={(item) => item.code}
          keyboardShouldPersistTaps="handled"
          style={{ maxHeight: 440 }}
          contentContainerStyle={{ paddingVertical: 8 }}
          ListEmptyComponent={
            <T color="muted" center style={{ padding: 24 }}>
              No country found
            </T>
          }
          renderItem={({ item }) => {
            const active = item.code === country;
            return (
              <Pressable
                onPress={() => {
                  onCountry(item.code);
                  closePicker();
                }}
                android_ripple={{ color: c.border }}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: active ? c.primarySoft : "transparent" }}
              >
                <Text style={{ fontSize: 18 }}>{flagOf(item.code)}</Text>
                <T variant="bodyStrong" color={active ? "primary" : "text"} style={{ flex: 1 }}>
                  {item.name}
                </T>
                <T variant="mono" color="muted">
                  +{item.dial}
                </T>
                {active ? <Feather name="check" size={18} color={c.primary} /> : null}
              </Pressable>
            );
          }}
        />
      </Sheet>
    </Field>
  );
}
