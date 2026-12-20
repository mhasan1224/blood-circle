"use client";

import { MotionConfig, motion } from "framer-motion";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { toast } from "sonner";

import { BLOOD_GROUPS } from "@/features/users/user-profile-types";
import { ApiClientError } from "@/lib/api-client";
import LocationSelector from "@/features/location/location-selector";
import DonorCard from "./donor-card";
import {
  searchDonors,
  type DonorSearchCriteria,
  type DonorSearchResult,
} from "./donor-search-api";

const PAGE_LIMIT = 10;

const FIELD_CLASS =
  "mt-2 h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-950 shadow-sm outline-none transition focus-visible:border-rose-500 focus-visible:ring-2 focus-visible:ring-rose-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

const LABEL_CLASS = "text-sm font-medium text-slate-800 dark:text-slate-200";

type SearchFormValues = {
  bloodGroup: string;
  divisionCode: string;
  district: string;
  upazila: string;
};

type SubmittedSearch = {
  criteria: DonorSearchCriteria;
  page: number;
};

const EMPTY_VALUES: SearchFormValues = {
  bloodGroup: "",
  divisionCode: "",
  district: "",
  upazila: "",
};

const getSearchCriteria = (values: SearchFormValues): DonorSearchCriteria => {
  const bloodGroup = BLOOD_GROUPS.find(
    (candidate) => candidate === values.bloodGroup,
  );
  const district = values.district.trim();
  const upazila = values.upazila.trim();
  const divisionCode =
    district || upazila ? values.divisionCode : "";

  return {
    ...(bloodGroup ? { bloodGroup } : {}),
    ...(divisionCode ? { divisionCode } : {}),
    ...(district ? { district } : {}),
    ...(upazila ? { upazila } : {}),
  };
};

const getErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to search donors. Please try again.";

function SearchLoading() {
  return (
    <div
      aria-label="Loading donors"
      aria-busy="true"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: 3 }, (_, index) => (
        <div
          className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          key={index}
        />
      ))}
    </div>
  );
}

function SearchState({
  title,
  message,
  action,
  onAction,
}: {
  title: string;
  message: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div
      className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center dark:border-slate-800 dark:bg-slate-900"
      role={action ? "alert" : "status"}
    >
      <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-400">
        {message}
      </p>
      {action && onAction ? (
        <button
          className="mt-5 inline-flex min-h-10 items-center justify-center rounded-md bg-rose-700 px-4 text-sm font-semibold text-white transition hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
          onClick={onAction}
          type="button"
        >
          {action}
        </button>
      ) : null}
    </div>
  );
}

export default function DonorSearchPage() {
  const [values, setValues] = useState<SearchFormValues>(EMPTY_VALUES);
  const [result, setResult] = useState<DonorSearchResult | null>(null);
  const [submittedSearch, setSubmittedSearch] =
    useState<SubmittedSearch | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const requestId = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      requestId.current += 1;
      activeRequest.current?.abort();
    },
    [],
  );

  const runSearch = async (criteria: DonorSearchCriteria, page: number) => {
    const currentRequestId = ++requestId.current;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setSubmittedSearch({ criteria, page });
    setIsLoading(true);
    setErrorMessage(null);
    setResult(null);

    try {
      const nextResult = await searchDonors({
        ...criteria,
        page,
        limit: PAGE_LIMIT,
        signal: controller.signal,
      });

      if (!controller.signal.aborted && currentRequestId === requestId.current) {
        setResult(nextResult);
      }
    } catch (error) {
      if (!controller.signal.aborted && currentRequestId === requestId.current) {
        const message = getErrorMessage(error);
        setErrorMessage(message);
        toast.error(message);
      }
    } finally {
      if (!controller.signal.aborted && currentRequestId === requestId.current) {
        setIsLoading(false);
      }
    }
  };

  const resetSearchState = () => {
    requestId.current += 1;
    activeRequest.current?.abort();
    activeRequest.current = null;
    setIsLoading(false);
    setResult(null);
    setSubmittedSearch(null);
    setErrorMessage(null);
    setValidationError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const criteria = getSearchCriteria(values);

    if (values.district.trim().length > 100 || values.upazila.trim().length > 100) {
      const message = "District and upazila filters must be 100 characters or fewer.";
      setValidationError(message);
      toast.error(message);
      return;
    }

    if (Object.keys(criteria).length === 0) {
      const message = "Choose at least one filter to search for donors.";
      setValidationError(message);
      toast.error(message);
      return;
    }

    setValidationError(null);
    void runSearch(criteria, 1);
  };

  const updateValue = (field: keyof SearchFormValues, value: string) => {
    resetSearchState();
    setValues((current) => ({ ...current, [field]: value }));
  };

  const updateLocationValue = (
    field: "divisionCode" | "district" | "upazila",
    value: string,
  ) => {
    resetSearchState();
    setValues((current) => {
      if (field === "divisionCode") {
        return { ...current, divisionCode: value, district: "", upazila: "" };
      }

      if (field === "district") {
        return { ...current, district: value, upazila: "" };
      }

      return { ...current, upazila: value };
    });
  };

  const changePage = (page: number) => {
    if (submittedSearch) {
      void runSearch(submittedSearch.criteria, page);
    }
  };

  return (
    <div className="min-h-[70vh] bg-slate-50 px-4 py-10 dark:bg-slate-950 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-6xl">
        <header className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-rose-700 dark:text-rose-300">
            Blood Circle community
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            Search blood donors
          </h1>
          <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-400">
            Find active donor profiles by blood group or location. Search results
            show only public profile details.
          </p>
        </header>

        <form
          aria-label="Donor search filters"
          className="mt-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"
          onSubmit={handleSubmit}
        >
          <div className="grid gap-5 md:grid-cols-3">
            <div>
              <label className={LABEL_CLASS} htmlFor="donor-search-blood-group">
                Blood group
              </label>
              <select
                className={FIELD_CLASS}
                id="donor-search-blood-group"
                onChange={(event) => updateValue("bloodGroup", event.target.value)}
                value={values.bloodGroup}
              >
                <option value="">Any blood group</option>
                {BLOOD_GROUPS.map((bloodGroup) => (
                  <option key={bloodGroup} value={bloodGroup}>
                    {bloodGroup}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <LocationSelector
                district={values.district}
                divisionCode={values.divisionCode}
                errorClassName="mt-1.5 text-xs text-rose-700 dark:text-rose-300"
                idPrefix="donor-search"
                labelClassName={LABEL_CLASS}
                onDistrictChange={(value) =>
                  updateLocationValue("district", value)
                }
                onDivisionChange={(value) =>
                  updateLocationValue("divisionCode", value)
                }
                onUpazilaChange={(value) =>
                  updateLocationValue("upazila", value)
                }
                selectClassName={FIELD_CLASS}
                upazila={values.upazila}
              />
            </div>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-500 dark:text-slate-400">
            Location filters match the profile location exactly, ignoring
            capitalization. Changing the district clears the upazila filter.
          </p>
          {validationError ? (
            <p className="mt-3 text-sm font-medium text-rose-700 dark:text-rose-300" role="alert">
              {validationError}
            </p>
          ) : null}
          <div className="mt-5 flex justify-end">
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-rose-700 px-5 text-sm font-semibold text-white transition hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-slate-900"
              disabled={isLoading}
              type="submit"
            >
              {isLoading ? "Searching..." : "Search donors"}
            </button>
          </div>
        </form>

        <section
          aria-busy={isLoading}
          aria-label="Donor search results"
          className="mt-8"
          aria-live="polite"
        >
          {isLoading ? (
            <SearchLoading />
          ) : errorMessage ? (
            <SearchState
              action="Retry search"
              message={errorMessage}
              onAction={() => {
                if (submittedSearch) {
                  void runSearch(submittedSearch.criteria, submittedSearch.page);
                }
              }}
              title="We couldn’t load donor results"
            />
          ) : result ? (
            result.donors.length > 0 ? (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {result.pagination.totalItems}{" "}
                    {result.pagination.totalItems === 1 ? "donor" : "donors"}{" "}
                    found
                  </p>
                  {result.pagination.totalPages > 0 ? (
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Page {result.pagination.page} of{" "}
                      {result.pagination.totalPages}
                    </p>
                  ) : null}
                </div>
                <MotionConfig reducedMotion="user">
                  <motion.ul
                    animate={{ opacity: 1, y: 0 }}
                    className="grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3"
                    initial={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                  >
                    {result.donors.map((donor) => (
                      <li key={donor.id}>
                        <DonorCard donor={donor} />
                      </li>
                    ))}
                  </motion.ul>
                </MotionConfig>
                {result.pagination.totalPages > 1 ? (
                  <nav
                    aria-label="Donor result pages"
                    className="mt-6 flex items-center justify-center gap-3"
                  >
                    <button
                      className="min-h-10 rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-700 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
                      disabled={result.pagination.page <= 1}
                      onClick={() => changePage(result.pagination.page - 1)}
                      type="button"
                    >
                      Previous
                    </button>
                    <button
                      className="min-h-10 rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-700 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
                      disabled={
                        result.pagination.page >= result.pagination.totalPages
                      }
                      onClick={() => changePage(result.pagination.page + 1)}
                      type="button"
                    >
                      Next
                    </button>
                  </nav>
                ) : null}
              </>
            ) : (
              <SearchState
                message="Try another blood group, district, or upazila to find matching active donors."
                title="No donors found"
              />
            )
          ) : (
            <SearchState
              message="Choose at least one filter above and search to view matching active donor profiles."
              title="Start with a search"
            />
          )}
        </section>
      </div>
    </div>
  );
}
