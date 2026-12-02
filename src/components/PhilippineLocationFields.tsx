"use client";

import React, { useEffect, useRef, useState } from "react";
import { Compass, LocateFixed, Loader2, MapPin } from "lucide-react";
import { useKonsulta } from "@/context/KonsultaContext";
import type { UiLanguage } from "@/lib/i18n";
import {
  type PhilippineAddressValue,
  getBarangayOptions,
  getCityOptions,
  getRegionOptions,
  getStreetOptions,
} from "@/lib/ph-locations";

const CUSTOM_STREET_SENTINEL = "__CUSTOM_STREET__";

export function PhilippineLocationFields({
  idPrefix,
  value,
  onChange,
  language,
  compact = false,
}: {
  idPrefix: string;
  value: PhilippineAddressValue;
  onChange: (next: PhilippineAddressValue) => void;
  language: UiLanguage;
  compact?: boolean;
}) {
  const { userLocation, locationStatus, locationError, requestExactLocation } =
    useKonsulta();
  const fil = language === "fil";
  const t = (en: string, tl: string) => (fil ? tl : en);

  const [useCustomStreet, setUseCustomStreet] = useState(false);
  const manualEditRef = useRef(false);
  const appliedDetectedAtRef = useRef<string | null>(null);

  useEffect(() => {
    if (!userLocation) return;
    if (manualEditRef.current) return;
    if (appliedDetectedAtRef.current === userLocation.detectedAt) return;

    appliedDetectedAtRef.current = userLocation.detectedAt;
    onChange({
      region: userLocation.region,
      city: userLocation.city,
      barangay: userLocation.barangay,
      streetAddress: userLocation.streetAddress,
    });
  }, [userLocation, onChange]);

  const regionOptions = getRegionOptions([
    value.region,
    userLocation?.region,
  ]);
  const cityOptions = getCityOptions(value.region, [
    value.city,
    userLocation?.region === value.region ? userLocation.city : undefined,
  ]);
  const barangayOptions = getBarangayOptions(value.region, value.city, [
    value.barangay,
    userLocation?.city === value.city ? userLocation.barangay : undefined,
  ]);
  const streetOptions = getStreetOptions(
    value.region,
    value.city,
    value.barangay,
    [
      value.streetAddress,
      userLocation?.barangay === value.barangay
        ? userLocation.streetAddress
        : undefined,
    ]
  );

  const handleRegionChange = (nextRegion: string) => {
    manualEditRef.current = true;
    const nextCities = getCityOptions(nextRegion);
    const nextCity = nextCities[0] ?? "";
    const nextBarangays = getBarangayOptions(nextRegion, nextCity);
    const nextBarangay = nextBarangays[0] ?? "";
    const nextStreets = getStreetOptions(nextRegion, nextCity, nextBarangay);
    const nextStreet = nextStreets[0] ?? "";
    setUseCustomStreet(false);
    onChange({
      region: nextRegion,
      city: nextCity,
      barangay: nextBarangay,
      streetAddress: nextStreet,
    });
  };

  const handleCityChange = (nextCity: string) => {
    manualEditRef.current = true;
    const nextBarangays = getBarangayOptions(value.region, nextCity);
    const nextBarangay = nextBarangays[0] ?? "";
    const nextStreets = getStreetOptions(value.region, nextCity, nextBarangay);
    const nextStreet = nextStreets[0] ?? "";
    setUseCustomStreet(false);
    onChange({
      ...value,
      city: nextCity,
      barangay: nextBarangay,
      streetAddress: nextStreet,
    });
  };

  const handleBarangayChange = (nextBarangay: string) => {
    manualEditRef.current = true;
    const nextStreets = getStreetOptions(value.region, value.city, nextBarangay);
    const nextStreet = nextStreets[0] ?? "";
    setUseCustomStreet(false);
    onChange({
      ...value,
      barangay: nextBarangay,
      streetAddress: nextStreet,
    });
  };

  const handleStreetSelectChange = (selected: string) => {
    manualEditRef.current = true;
    if (selected === CUSTOM_STREET_SENTINEL) {
      setUseCustomStreet(true);
      onChange({ ...value, streetAddress: "" });
      return;
    }
    setUseCustomStreet(false);
    onChange({ ...value, streetAddress: selected });
  };

  const handlePinpointClick = async () => {
    manualEditRef.current = false;
    const resolved = await requestExactLocation();
    if (resolved) {
      appliedDetectedAtRef.current = resolved.detectedAt;
      setUseCustomStreet(false);
      onChange({
        region: resolved.region,
        city: resolved.city,
        barangay: resolved.barangay,
        streetAddress: resolved.streetAddress,
      });
    }
  };

  const fieldLabelClass = compact
    ? "mb-1 block text-xs font-medium text-stone-700"
    : "mb-1.5 block text-xs font-medium text-stone-700 sm:text-sm";
  const selectClass = compact
    ? "w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
    : "tap-target w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-950 focus:border-teal-700 focus:outline-none";

  return (
    <div className="space-y-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-start gap-2">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-800">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-stone-900 sm:text-sm">
              {t("Location & exact address", "Lokasyon at eksaktong address")}
            </p>
            <p className="text-xs text-stone-600">
              {userLocation
                ? t(
                    `GPS pinned: ${userLocation.streetAddress}, Brgy. ${userLocation.barangay}, ${userLocation.city}${
                      userLocation.accuracyMeters
                        ? ` (±${Math.round(userLocation.accuracyMeters)}m)`
                        : ""
                    }`,
                    `Nahanap sa GPS: ${userLocation.streetAddress}, Brgy. ${userLocation.barangay}, ${userLocation.city}${
                      userLocation.accuracyMeters
                        ? ` (±${Math.round(userLocation.accuracyMeters)}m)`
                        : ""
                    }`
                  )
                : locationError
                  ? locationError
                  : t(
                      "Allow Location Services so Region, City, Barangay, and Street fill automatically.",
                      "Payagan po ang Location Services upang awtomatikong mapunan ang inyong Rehiyon, Lungsod, Barangay, at Kalye."
                    )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handlePinpointClick}
          disabled={locationStatus === "locating"}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-teal-700/30 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 shadow-2xs transition-colors hover:bg-teal-50 disabled:opacity-60"
        >
          {locationStatus === "locating" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : userLocation ? (
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {locationStatus === "locating"
            ? t("Finding location...", "Hinahanap ang lokasyon...")
            : t("Pinpoint exact location", "Hanapin ang eksaktong lokasyon")}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-region`} className={fieldLabelClass}>
            {t("Region", "Rehiyon")}
          </label>
          <select
            id={`${idPrefix}-region`}
            name="region"
            autoComplete="address-level1"
            value={value.region}
            onChange={(e) => handleRegionChange(e.target.value)}
            className={selectClass}
          >
            {regionOptions.map((reg) => (
              <option key={reg} value={reg}>
                {reg}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-city`} className={fieldLabelClass}>
            {t("City / Municipality", "Lungsod / Bayan")}
          </label>
          <select
            id={`${idPrefix}-city`}
            name="city"
            autoComplete="address-level2"
            value={value.city}
            onChange={(e) => handleCityChange(e.target.value)}
            className={selectClass}
          >
            {cityOptions.map((ct) => (
              <option key={ct} value={ct}>
                {ct}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-barangay`} className={fieldLabelClass}>
            {t("Barangay", "Barangay")}
          </label>
          <select
            id={`${idPrefix}-barangay`}
            name="barangay"
            autoComplete="address-level3"
            value={value.barangay}
            onChange={(e) => handleBarangayChange(e.target.value)}
            className={selectClass}
          >
            {barangayOptions.map((brgy) => (
              <option key={brgy} value={brgy}>
                {brgy}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-street`} className={fieldLabelClass}>
            {t("Street address", "Kalye / Purok / Sitio")}
          </label>
          <select
            id={`${idPrefix}-street`}
            name="streetAddress"
            autoComplete="street-address"
            value={useCustomStreet ? CUSTOM_STREET_SENTINEL : value.streetAddress}
            onChange={(e) => handleStreetSelectChange(e.target.value)}
            className={selectClass}
          >
            {streetOptions.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
            <option value={CUSTOM_STREET_SENTINEL}>
              {t(
                "Other (type exact street or house no.)",
                "Iba pa (ilagay ang eksaktong kalye o purok)"
              )}
            </option>
          </select>
        </div>
      </div>

      {useCustomStreet && (
        <div>
          <label
            htmlFor={`${idPrefix}-street-custom`}
            className={fieldLabelClass}
          >
            {t("Type your exact street address", "Ilagay ang eksaktong kalye")}
          </label>
          <input
            id={`${idPrefix}-street-custom`}
            name="streetAddressLine1"
            type="text"
            autoComplete="address-line1"
            value={value.streetAddress}
            onChange={(e) => {
              manualEditRef.current = true;
              onChange({ ...value, streetAddress: e.target.value });
            }}
            placeholder={t(
              "e.g., #42 Purok 3, Sampaguita Street",
              "halimbawa: #42 Purok 3, Kalye Sampaguita"
            )}
            className={selectClass}
          />
        </div>
      )}
    </div>
  );
}
