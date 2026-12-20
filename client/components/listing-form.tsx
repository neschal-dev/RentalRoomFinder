"use client";

import {
  BedDouble,
  Building2,
  Check,
  Home,
  ImageOff,
  LocateFixed,
  Pencil,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { LocationPicker } from "@/components/map/location-picker";
import { MediaUploader } from "@/components/media-uploader";
import { Button } from "@/components/ui/button";
import {
  ChoiceChips,
  MoneyInput,
  Stepper,
  Switch,
} from "@/components/ui/controls";
import { Field, Input, Textarea } from "@/components/ui/form-field";
import { createApi } from "@/lib/api";
import { DEMO } from "@/lib/demo";
import {
  CITIES,
  CITY_CENTERS,
  FURNISHINGS,
  FURNISHING_LABELS,
  MIN_PHOTOS,
  PARKINGS,
  PARKING_LABELS,
  capitalize,
  errorLines,
  formatPrice,
  type City,
  type Facility,
  type MediaType,
  type MyListing,
} from "@/lib/listings";
import { SAMPLE_FACILITIES } from "@/lib/sample-listings";
import { suggest } from "@/lib/places";
import { mergePlaces, useLivePlaces } from "@/lib/use-live-places";
import { cn } from "@/lib/utils";

// Posting a place is five short steps instead of one long page. A preview card on the right
// shows how the place will look to tenants while the owner fills it in.
const STEPS = [
  { title: "The place", about: "What are you renting out?" },
  { title: "Where", about: "Tell us where it is." },
  { title: "Photos", about: "Good photos get the most replies." },
  { title: "Details", about: "Describe it and set the rent." },
  { title: "Review", about: "Check everything, then post." },
] as const;
const LAST = STEPS.length - 1;

type Media = { url: string; mediaType: MediaType };

// Everything the owner fills in, in one object. It is also what the draft saves.
type Draft = {
  propertyType: "room" | "flat" | "house";
  bedrooms: number;
  sizeSqft: string;
  furnishing: "none" | "semi" | "full";
  parking: "none" | "bike" | "car" | "both";
  city: City;
  area: string;
  latitude: number;
  longitude: number;
  showExactLocation: boolean;
  media: Media[];
  title: string;
  description: string;
  rentPrice: string; // digits only
  availableFrom: string; // YYYY-MM-DD
  facilityIds: string[];
  petsAllowed: boolean;
  smokingAllowed: boolean;
  alcoholAllowed: boolean;
};

const DRAFT_KEY = "fmap-listing-draft-v1";

function startingDraft(existing?: MyListing): Draft {
  return {
    propertyType: existing?.propertyType ?? "room",
    bedrooms: existing?.bedrooms ?? 1,
    sizeSqft: existing?.sizeSqft ? String(existing.sizeSqft) : "",
    furnishing: existing?.furnishing ?? "none",
    parking: existing?.parking ?? "none",
    city: existing?.city ?? "Kathmandu",
    area: existing?.area ?? "",
    latitude: existing?.latitude ?? CITY_CENTERS.Kathmandu.latitude,
    longitude: existing?.longitude ?? CITY_CENTERS.Kathmandu.longitude,
    // Off unless the owner chooses it: the public then sees a rough circle, not the door.
    showExactLocation: existing?.showExactLocation ?? false,
    media:
      existing?.media.map((m) => ({ url: m.url, mediaType: m.mediaType })) ??
      [],
    title: existing?.title ?? "",
    description: existing?.description ?? "",
    rentPrice: existing ? String(existing.rentPrice) : "",
    availableFrom: existing?.availableFrom ?? "",
    facilityIds: existing?.facilities.map((f) => f.id) ?? [],
    petsAllowed: existing?.petsAllowed ?? false,
    smokingAllowed: existing?.smokingAllowed ?? false,
    alcoholAllowed: existing?.alcoholAllowed ?? false,
  };
}

const TYPE_CARDS = [
  {
    value: "room",
    label: "Room",
    about: "A room in a shared place",
    icon: BedDouble,
  },
  { value: "flat", label: "Flat", about: "A whole flat", icon: Building2 },
  { value: "house", label: "House", about: "A whole house", icon: Home },
] as const;

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

// The add / edit form. Pass `existing` to edit a listing, leave it out to add a new one.
export function ListingForm({ existing }: { existing?: MyListing }) {
  const router = useRouter();
  const { isLoaded, getToken } = useAuth();
  const api = useMemo(() => createApi(getToken), [getToken]);

  const [d, setD] = useState<Draft>(() => startingDraft(existing));
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setD((old) => ({ ...old, [key]: value }));

  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0); // the furthest step opened, for the progress bar
  const [showErrors, setShowErrors] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [restored, setRestored] = useState(false);
  const [allFacilities, setAllFacilities] = useState<Facility[]>(
    DEMO ? SAMPLE_FACILITIES : [],
  );
  const top = useRef<HTMLDivElement>(null);

  // The facility choices come from the server.
  useEffect(() => {
    if (DEMO) return;
    api
      .get<Facility[]>("/facilities")
      .then((r) => setAllFacilities(r.data))
      .catch(() => {});
  }, [api]);

  // A new listing keeps a draft in this browser, so closing the tab loses nothing.
  // It is read once after the page is shown (the server has no localStorage).
  const draftReady = useRef(false);
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!existing) {
      try {
        const saved = localStorage.getItem(DRAFT_KEY);
        if (saved) {
          setD({ ...startingDraft(), ...JSON.parse(saved) });
          setRestored(true);
        }
      } catch {
        /* storage can be blocked; the form still works */
      }
    }
    draftReady.current = true;
  }, [existing]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (existing || !draftReady.current) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch {
      /* ignore */
    }
  }, [d, existing]);

  const photos = d.media.filter((m) => m.mediaType === "image").length;

  // What is wrong on each step, in plain words. Empty when the step is fine.
  function problems(forStep: number): Record<string, string> {
    const e: Record<string, string> = {};
    if (forStep === 0 && d.sizeSqft && Number(d.sizeSqft) < 1)
      e.sizeSqft = "Enter a size of 1 or more, or leave it empty.";
    if (forStep === 1 && d.area.trim().length < 2)
      e.area = "Enter the area or neighbourhood, for example Baneshwor.";
    if (forStep === 2) {
      if (uploading) e.photos = "Wait until the uploads finish.";
      else if (photos < MIN_PHOTOS)
        e.photos = `Add ${MIN_PHOTOS - photos} more photo${MIN_PHOTOS - photos === 1 ? "" : "s"} (at least ${MIN_PHOTOS} needed).`;
    }
    if (forStep === 3) {
      if (d.title.trim().length < 5)
        e.title = "The title needs at least 5 letters.";
      if (d.description.trim().length < 20)
        e.description = `Write at least 20 characters (you have ${d.description.trim().length}).`;
      if (!d.rentPrice || Number(d.rentPrice) < 500)
        e.rentPrice = "Enter the monthly rent, at least Rs 500.";
      if (!d.availableFrom)
        e.availableFrom = "Choose the date it is free from.";
    }
    return e;
  }
  const errors = problems(step);
  const stepIsFine = Object.keys(errors).length === 0;

  function goTo(next: number) {
    setStep(next);
    setReached((r) => Math.max(r, next));
    setShowErrors(false);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function next() {
    if (!stepIsFine) {
      setShowErrors(true);
      return;
    }
    goTo(step + 1);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (step < LAST) return next();

    // Check every step once more, and jump back to the first one with a problem.
    for (let i = 0; i < LAST; i++) {
      if (Object.keys(problems(i)).length > 0) {
        goTo(i);
        setShowErrors(true);
        return;
      }
    }
    if (DEMO) {
      setServerErrors(["Demo mode is on, so nothing is saved."]);
      return;
    }
    setServerErrors([]);
    setSaving(true);

    const body = {
      title: d.title.trim(),
      description: d.description.trim(),
      propertyType: d.propertyType,
      bedrooms: d.bedrooms,
      // On edit an empty box means "remove the size"; on create it is simply left out.
      ...(d.sizeSqft
        ? { sizeSqft: Number(d.sizeSqft) }
        : existing
          ? { sizeSqft: null }
          : {}),
      furnishing: d.furnishing,
      parking: d.parking,
      petsAllowed: d.petsAllowed,
      smokingAllowed: d.smokingAllowed,
      alcoholAllowed: d.alcoholAllowed,
      rentPrice: Number(d.rentPrice),
      city: d.city,
      area: d.area.trim(),
      latitude: d.latitude,
      longitude: d.longitude,
      showExactLocation: d.showExactLocation,
      availableFrom: d.availableFrom,
      facilityIds: d.facilityIds,
      media: d.media,
    };

    try {
      if (existing) {
        await api.patch(`/listings/${existing.id}`, body);
        router.push("/account/listings?saved=1");
      } else {
        const response = await api.post<MyListing>("/listings", body);
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {
          /* ignore */
        }
        router.push(`/account/listings?created=${response.data.status}`);
      }
    } catch (error) {
      setServerErrors(errorLines(error));
      setSaving(false);
    }
  }

  function useMyLocation() {
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setD((old) => ({
          ...old,
          latitude: Number(p.coords.latitude.toFixed(6)),
          longitude: Number(p.coords.longitude.toFixed(6)),
        }));
      },
      () =>
        setServerErrors([
          "Could not read your location. Click the map to place the pin instead.",
        ]),
    );
  }

  const shown = showErrors ? errors : {};

  return (
    <form
      onSubmit={submit}
      className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <div ref={top} className="min-w-0 scroll-mt-24">
        {/* Progress: one bar per step. Steps already opened can be clicked to go back. */}
        <nav aria-label="Steps" className="mb-8">
          <ol className="flex gap-2">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex-1">
                <button
                  type="button"
                  disabled={i > reached}
                  onClick={() => goTo(i)}
                  aria-current={i === step ? "step" : undefined}
                  aria-label={`Step ${i + 1}: ${s.title}`}
                  className={cn(
                    "h-1.5 w-full rounded-full transition-colors",
                    i <= step
                      ? "bg-primary"
                      : i <= reached
                        ? "bg-primary/40"
                        : "bg-border",
                    i <= reached && "cursor-pointer",
                  )}
                />
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-muted-foreground">
            Step {step + 1} of {STEPS.length}
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            {STEPS[step]!.about}
          </h2>
        </nav>

        {restored && (
          <p className="mb-6 flex flex-wrap items-center gap-x-3 rounded-xl bg-muted px-4 py-3 text-sm">
            We brought back the draft you were working on.
            <button
              type="button"
              className="cursor-pointer font-semibold underline underline-offset-4"
              onClick={() => {
                setD(startingDraft());
                setRestored(false);
                try {
                  localStorage.removeItem(DRAFT_KEY);
                } catch {
                  /* ignore */
                }
              }}
            >
              Start over
            </button>
          </p>
        )}

        {serverErrors.length > 0 && (
          <ul
            role="alert"
            className="mb-6 list-disc space-y-1 rounded-xl border border-danger/40 bg-danger-soft p-4 pl-8 text-sm text-danger"
          >
            {serverErrors.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}

        <div className="space-y-8">
          {step === 0 && (
            <>
              <div
                role="radiogroup"
                aria-label="Type of place"
                className="grid gap-3 sm:grid-cols-3"
              >
                {TYPE_CARDS.map(({ value, label, about, icon: Icon }) => {
                  const chosen = d.propertyType === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={chosen}
                      onClick={() => set("propertyType", value)}
                      className={cn(
                        "flex cursor-pointer flex-col items-start gap-3 rounded-2xl border-2 p-5 text-left transition-colors",
                        chosen
                          ? "border-primary bg-muted"
                          : "border-border hover:border-foreground/40",
                      )}
                    >
                      <Icon className="size-7" strokeWidth={1.5} />
                      <span>
                        <span className="block font-bold">{label}</span>
                        <span className="block text-sm text-muted-foreground">
                          {about}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <Group title="Bedrooms">
                <div className="max-w-xs">
                  <Stepper
                    label="bedrooms"
                    value={d.bedrooms}
                    onChange={(v) => set("bedrooms", v)}
                  />
                </div>
              </Group>

              <Group title="Furnishing">
                <ChoiceChips
                  label="Furnishing"
                  value={d.furnishing}
                  onChange={(v) => set("furnishing", v as Draft["furnishing"])}
                  options={FURNISHINGS.map((f) => ({
                    value: f,
                    label: FURNISHING_LABELS[f],
                  }))}
                />
              </Group>

              <Group title="Parking">
                <ChoiceChips
                  label="Parking"
                  value={d.parking}
                  onChange={(v) => set("parking", v as Draft["parking"])}
                  options={PARKINGS.map((p) => ({
                    value: p,
                    label: PARKING_LABELS[p],
                  }))}
                />
              </Group>

              <Field
                label="Size in square feet (optional)"
                error={shown.sizeSqft}
                className="sm:max-w-xs"
              >
                <MoneyLike
                  value={d.sizeSqft}
                  onChange={(v) => set("sizeSqft", v)}
                  suffix="sq ft"
                  label="Size in square feet"
                />
              </Field>
            </>
          )}

          {step === 1 && (
            <>
              <Group title="City">
                <ChoiceChips
                  label="City"
                  value={d.city}
                  onChange={(c) => {
                    set("city", c as City);
                    // A new listing starts its pin in the middle of the chosen city.
                    if (!existing) {
                      setD((old) => ({
                        ...old,
                        city: c as City,
                        latitude: CITY_CENTERS[c as City].latitude,
                        longitude: CITY_CENTERS[c as City].longitude,
                      }));
                    }
                  }}
                  options={CITIES.map((c) => ({ value: c, label: c }))}
                />
              </Group>

              <Field label="Area or neighbourhood" error={shown.area}>
                <Input
                  value={d.area}
                  onChange={(e) => set("area", e.target.value)}
                  maxLength={80}
                  placeholder="For example, Baneshwor"
                />
              </Field>

              <section className="space-y-3">
                <div>
                  <h3 className="font-semibold">Put the pin on the property</h3>
                  <p className="text-sm text-muted-foreground">
                    Search a landmark to jump there, then drag the pin to the
                    exact spot. The pin is also used to work out travel times.
                  </p>
                </div>
                <PlaceJump
                  onPlace={(lat, lng) =>
                    setD((old) => ({ ...old, latitude: lat, longitude: lng }))
                  }
                  onArea={(name) => set("area", name)}
                />
                <LocationPicker
                  latitude={d.latitude}
                  longitude={d.longitude}
                  onChange={(lat, lng) =>
                    setD((old) => ({
                      ...old,
                      latitude: Number(lat.toFixed(6)),
                      longitude: Number(lng.toFixed(6)),
                    }))
                  }
                />
                <Button variant="outline" onClick={useMyLocation}>
                  <LocateFixed />
                  Use my current location
                </Button>
              </section>

              <div className="rounded-2xl border border-border p-4">
                <Switch
                  label="Show the exact spot on the map"
                  checked={d.showExactLocation}
                  onChange={(v) => set("showExactLocation", v)}
                />
                <p className="mt-2 text-sm text-muted-foreground">
                  {d.showExactLocation
                    ? "Visitors will see a pin on the property."
                    : "Visitors will see a rough circle around the area, not your door. This is safer, so it is the default."}
                </p>
              </div>
            </>
          )}

          {step === 2 && (
            <section className="space-y-3">
              <MediaUploader
                initial={d.media}
                api={api}
                onChange={(done, busy) => {
                  set("media", done);
                  setUploading(busy);
                }}
                onError={(message) => setServerErrors(message ? [message] : [])}
              />
              {shown.photos && (
                <p role="alert" className="text-sm font-medium text-danger">
                  {shown.photos}
                </p>
              )}
            </section>
          )}

          {step === 3 && (
            <>
              <Field
                label="Title"
                error={shown.title}
                hint={`${d.title.length}/120`}
              >
                <Input
                  value={d.title}
                  onChange={(e) => set("title", e.target.value)}
                  maxLength={120}
                  placeholder="For example, Sunny room near Banepa Hospital"
                />
              </Field>

              <Field
                label="Description"
                error={shown.description}
                hint={`Mention the floor, water, neighbours and anything a renter should know. ${d.description.length}/5000`}
              >
                <Textarea
                  value={d.description}
                  onChange={(e) => set("description", e.target.value)}
                  maxLength={5000}
                  rows={6}
                />
              </Field>

              <div className="grid gap-6 sm:grid-cols-2">
                <Field label="Rent a month" error={shown.rentPrice}>
                  <MoneyInput
                    label="Rent a month"
                    value={d.rentPrice}
                    onChange={(v) => set("rentPrice", v)}
                    placeholder="For example 12,000"
                  />
                </Field>
                <Field label="Free from" error={shown.availableFrom}>
                  <Input
                    type="date"
                    value={d.availableFrom}
                    onChange={(e) => set("availableFrom", e.target.value)}
                  />
                  <span className="mt-2 flex gap-2">
                    <QuickDate
                      label="Today"
                      onClick={() => set("availableFrom", isoDay(new Date()))}
                    />
                    <QuickDate
                      label="Next month"
                      onClick={() => {
                        const n = new Date();
                        set(
                          "availableFrom",
                          isoDay(
                            new Date(n.getFullYear(), n.getMonth() + 1, 2),
                          ),
                        );
                      }}
                    />
                  </span>
                </Field>
              </div>

              <Group title="What comes with it">
                {allFacilities.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No facilities have been added yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {allFacilities.map((f) => {
                      const on = d.facilityIds.includes(f.id);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            set(
                              "facilityIds",
                              on
                                ? d.facilityIds.filter((x) => x !== f.id)
                                : [...d.facilityIds, f.id],
                            )
                          }
                          className={cn(
                            "inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
                            on
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border hover:border-foreground/40",
                          )}
                        >
                          {on && <Check className="size-4" />}
                          {f.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </Group>

              <Group title="House rules">
                <div className="space-y-4 rounded-2xl border border-border p-4">
                  <Switch
                    label="Pets allowed"
                    checked={d.petsAllowed}
                    onChange={(v) => set("petsAllowed", v)}
                  />
                  <Switch
                    label="Smoking allowed"
                    checked={d.smokingAllowed}
                    onChange={(v) => set("smokingAllowed", v)}
                  />
                  <Switch
                    label="Alcohol allowed"
                    checked={d.alcoholAllowed}
                    onChange={(v) => set("alcoholAllowed", v)}
                  />
                </div>
              </Group>
            </>
          )}

          {step === LAST && (
            <div className="space-y-4">
              <ReviewCard title="The place" onEdit={() => goTo(0)}>
                {capitalize(d.propertyType)} · {d.bedrooms}{" "}
                {d.bedrooms === 1 ? "bedroom" : "bedrooms"} ·{" "}
                {FURNISHING_LABELS[d.furnishing]}
                <br />
                Parking: {PARKING_LABELS[d.parking]}
                {d.sizeSqft && ` · ${d.sizeSqft} sq ft`}
              </ReviewCard>
              <ReviewCard title="Where" onEdit={() => goTo(1)}>
                {d.area}, {d.city}
                <br />
                {d.showExactLocation
                  ? "The exact spot is shown on the map."
                  : "A rough circle is shown, not the exact spot."}
              </ReviewCard>
              <ReviewCard title="Photos" onEdit={() => goTo(2)}>
                <span className="flex gap-2 overflow-x-auto">
                  {d.media
                    .filter((m) => m.mediaType === "image")
                    .slice(0, 6)
                    .map((m) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={m.url}
                        src={m.url}
                        alt=""
                        className="size-16 shrink-0 rounded-lg object-cover"
                      />
                    ))}
                </span>
              </ReviewCard>
              <ReviewCard title="Details" onEdit={() => goTo(3)}>
                <strong>{d.title}</strong>
                <br />
                {formatPrice(Number(d.rentPrice))} a month · free from{" "}
                {d.availableFrom}
                <br />
                <span className="line-clamp-3 text-muted-foreground">
                  {d.description}
                </span>
              </ReviewCard>
            </div>
          )}
        </div>

        {/* Back and Next stay at the bottom of the screen, so they are always in reach. */}
        <div className="sticky bottom-0 z-20 -mx-4 mt-10 flex items-center justify-between border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:mx-0 sm:px-0">
          {step === 0 ? (
            <Link
              href="/account/listings"
              className="text-sm font-semibold underline underline-offset-4"
            >
              Cancel
            </Link>
          ) : (
            <Button variant="outline" onClick={() => goTo(step - 1)}>
              Back
            </Button>
          )}
          <Button
            type="submit"
            size="lg"
            disabled={saving || (step === LAST && (uploading || !isLoaded))}
          >
            {step < LAST
              ? "Next"
              : saving
                ? "Saving…"
                : existing
                  ? "Save changes"
                  : "Post place"}
          </Button>
        </div>
      </div>

      {/* The preview: how the card looks on the search page. Wide screens only. */}
      <aside className="hidden lg:block">
        <div className="sticky top-6">
          <p className="mb-3 text-sm font-semibold">How tenants will see it</p>
          <PreviewCard d={d} />
        </div>
      </aside>
    </form>
  );
}

// A titled block inside a step.
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  );
}

// A digits-only box with a unit after it (used for the size).
function MoneyLike({
  value,
  onChange,
  suffix,
  label,
}: {
  value: string;
  onChange: (digits: string) => void;
  suffix: string;
  label: string;
}) {
  return (
    <span className="flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-3.5 focus-within:border-foreground">
      <input
        data-bare
        aria-label={label}
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(e) =>
          onChange(e.target.value.replace(/\D/g, "").slice(0, 6))
        }
        className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none"
      />
      <span className="text-sm text-muted-foreground">{suffix}</span>
    </span>
  );
}

function QuickDate({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-8 cursor-pointer rounded-full border border-border px-3 text-xs font-medium hover:border-foreground/40"
    >
      {label}
    </button>
  );
}

// A summary of one step on the last screen, with a button to go back and change it.
function ReviewCard({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border p-5">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-bold">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="flex cursor-pointer items-center gap-1.5 text-sm font-semibold underline underline-offset-4"
        >
          <Pencil className="size-3.5" />
          Edit
        </button>
      </div>
      <div className="text-sm leading-relaxed">{children}</div>
    </section>
  );
}

// The same look as a card on the search page, but it only shows; it does not link anywhere.
function PreviewCard({ d }: { d: Draft }) {
  const cover = d.media.find((m) => m.mediaType === "image");
  return (
    <div>
      <div className="aspect-[20/19] overflow-hidden rounded-2xl bg-muted">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover.url} alt="" className="size-full object-cover" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageOff className="size-8" aria-hidden="true" />
            <span className="text-sm">Your cover photo shows here</span>
          </div>
        )}
      </div>
      <div className="mt-3 space-y-0.5 text-[15px] leading-snug">
        <p className="line-clamp-1 font-semibold">
          {capitalize(d.propertyType)} in {d.area.trim() || "your area"}
        </p>
        <p className="line-clamp-1 text-muted-foreground">
          {d.bedrooms} {d.bedrooms === 1 ? "bedroom" : "bedrooms"} ·{" "}
          {FURNISHING_LABELS[d.furnishing]}
        </p>
        <p className="pt-1">
          <span className="font-bold">
            {d.rentPrice ? formatPrice(Number(d.rentPrice)) : "Rs —"}
          </span>
          <span className="text-muted-foreground"> month</span>
        </p>
      </div>
    </div>
  );
}

// A small search box for the location step. Pick a landmark and the map jumps there;
// pick a neighbourhood and the area box is filled in.
function PlaceJump({
  onPlace,
  onArea,
}: {
  onPlace: (latitude: number, longitude: number) => void;
  onArea: (name: string) => void;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const live = useLivePlaces(text);
  const matches = mergePlaces(suggest(text, 5), live, 7).filter(
    (p) => p.kind !== "city",
  );

  return (
    <div className="relative">
      <Input
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        placeholder="Search a landmark or neighbourhood"
        aria-label="Search a landmark or neighbourhood"
        autoComplete="off"
      />
      {open && matches.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-border bg-card p-1 shadow-xl">
          {matches.map((p) => (
            <li key={p.name}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (p.kind === "place") onPlace(p.latitude!, p.longitude!);
                  else onArea(p.name);
                  setText("");
                  setOpen(false);
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
              >
                <span className="font-medium">{p.name}</span>
                <span className="ml-3 truncate text-xs text-muted-foreground">
                  {p.kind === "place"
                    ? (p.detail ?? "Move the pin here")
                    : "Fill in the area"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
