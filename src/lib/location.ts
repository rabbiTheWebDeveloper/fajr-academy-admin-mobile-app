import { Linking } from "react-native";
import * as Location from "expo-location";

export interface CheckInPosition {
  lat: number;
  lng: number;
  /** Metres, rounded (the website sends Math.round(coords.accuracy)) */
  accuracy: number;
}

/** A refusal the screen can show as-is. `openSettings` is set when only the phone's Settings can lift it. */
export class LocationError extends Error {
  openSettings: boolean;
  constructor(message: string, openSettings = false) {
    super(message);
    this.name = "LocationError";
    this.openSettings = openSettings;
  }
}

/** The website waits 12 s for the browser's GPS fix */
const FIX_TIMEOUT_MS = 12000;

/**
 * The phone's current position for an attendance check-in or check-out, like the website's browser GPS call
 * (high accuracy, no cached fix). The website's messages are kept: permission denied, timed out, not obtained.
 *
 * The street address is left to the server, which looks it up from the coordinates when none is sent (the same
 * OpenStreetMap lookup the website does in the browser).
 */
export async function getCheckInPosition(): Promise<CheckInPosition> {
  const permission = await Location.requestForegroundPermissionsAsync().catch(() => null);
  if (!permission || permission.status !== Location.PermissionStatus.GRANTED) {
    // "Don't ask again" (or a second refusal on newer Android) can only be undone in Settings
    throw new LocationError("Location permission denied. Please allow GPS access.", !!permission && !permission.canAskAgain);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), FIX_TIMEOUT_MS);
  });
  try {
    // mayShowUserSettingsDialog: when the phone's location is switched off, Android offers to switch it on
    const request = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: true });
    // If the timeout wins, a later failure of the request must not surface as an unhandled rejection
    request.catch(() => undefined);
    const fix = await Promise.race([request, timeout]);
    if (fix !== "timeout") return toPosition(fix);
    // Indoors a fresh GPS fix can take longer than the website's 12 s. A fix from the last two minutes that is
    // good to 150 m still places the person at the office; anything older or vaguer is refused as on the website.
    const recent = await Location.getLastKnownPositionAsync({ maxAge: 120000, requiredAccuracy: 150 }).catch(() => null);
    if (recent) return toPosition(recent);
    throw new LocationError("Location request timed out. Please try again.");
  } catch (error) {
    if (error instanceof LocationError) throw error;
    const servicesOn = await Location.hasServicesEnabledAsync().catch(() => true);
    if (!servicesOn) throw new LocationError("Location is turned off on this phone. Please turn on GPS and try again.");
    throw new LocationError("Could not obtain location.");
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function toPosition(fix: Location.LocationObject): CheckInPosition {
  return { lat: fix.coords.latitude, lng: fix.coords.longitude, accuracy: Math.round(fix.coords.accuracy ?? 0) };
}

/** Opens this app's page in the phone's Settings (to allow location after "Don't ask again") */
export function openAppSettings(): void {
  try {
    void Linking.openSettings().catch(() => undefined);
  } catch {
    // Not available on this platform (the web test build): nothing to open
  }
}
