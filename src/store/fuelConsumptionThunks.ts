import { createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import {
  fuelConsumptionApi,
  fuelRequestError,
  isFuelBackendUnavailable,
  readFuelConsumption,
} from "../api";
import type { ApiPublicationRequest } from "../api/generated/FuelConsumptionsApi";
import { FUEL_CONSUMPTIONS_MOCK } from "../modules/mock";
import { savePwaLike, withPwaLike } from "../modules/pwaPreferences";
import type { FuelRootState } from "./index";
import { mockOnly } from "../deployment";

const fuelThunk = createAsyncThunk.withTypes<{ state: FuelRootState; rejectValue: string }>();
const statusIs = (error: unknown, status: number) =>
  axios.isAxiosError(error) && error.response?.status === status;

type FuelRefreshOptions = { refresh?: boolean };

export const loadFuelConsumptions = fuelThunk(
  "fuelConsumptions/loadList",
  async (options: FuelRefreshOptions | undefined, { getState, signal, rejectWithValue }) => {
    const { fuelUser, fuelConsumptions } = getState();
    const { minimum, maximum } = fuelConsumptions.appliedRange;
    const consumption_min = minimum === "" ? undefined : Number(minimum);
    const consumption_max = maximum === "" ? undefined : Number(maximum);
    const filterMock = () => FUEL_CONSUMPTIONS_MOCK.filter(({ consumption_rate }) =>
      (consumption_min === undefined || consumption_rate >= consumption_min) &&
      (consumption_max === undefined || consumption_rate <= consumption_max),
    );
    if (mockOnly) return filterMock().map(withPwaLike);

    try {
      const { data } = await fuelConsumptionApi.listFuelConsumptions(
        { consumption_min, consumption_max }, { signal },
      );
      const latest = getState();
      if (options?.refresh && (latest.fuelUser !== fuelUser ||
        latest.fuelConsumptions.automobiles !== fuelConsumptions.automobiles ||
        latest.fuelConsumptions.appliedRange !== fuelConsumptions.appliedRange)) {
        return rejectWithValue("");
      }
      return data.map(readFuelConsumption);
    } catch (error) {
      if (import.meta.env.DEV && !options?.refresh && !fuelUser.login && isFuelBackendUnavailable(error)) {
        return filterMock();
      }
      return rejectWithValue(fuelRequestError(error, "Не удалось загрузить автомобили."));
    }
  },
);

type FuelFeedQuery = { id?: number; next?: boolean };

function mockFeed({ id, next }: FuelFeedQuery) {
  const first = FUEL_CONSUMPTIONS_MOCK[0];
  if (id === undefined) return first;
  if (next) return FUEL_CONSUMPTIONS_MOCK.find((car) => car.id > id) ?? first;
  return FUEL_CONSUMPTIONS_MOCK.find((car) => car.id === id) ?? null;
}

export const loadFuelConsumptionFeed = fuelThunk(
  "fuelConsumptions/loadFeed",
  async ({ refresh, ...query }: FuelFeedQuery & FuelRefreshOptions, { getState, signal, rejectWithValue }) => {
    if (mockOnly) {
      const car = mockFeed(query);
      return car && withPwaLike(car);
    }
    const { fuelUser, fuelConsumptions } = getState();
    const isStaleRefresh = () => {
      const latest = getState();
      return refresh && (latest.fuelUser !== fuelUser ||
        latest.fuelConsumptions.feedAutomobile !== fuelConsumptions.feedAutomobile);
    };
    try {
      let response;
      try {
        response = await fuelConsumptionApi.getFuelConsumptionFeed(query, { signal });
      } catch (error) {
        // Бэкенд отвечает 404 после последнего автомобиля. Продолжаем с первого.
        if (!query.next || !statusIs(error, 404)) throw error;
        response = await fuelConsumptionApi.getFuelConsumptionFeed({}, { signal });
      }
      if (isStaleRefresh()) return rejectWithValue("");
      return readFuelConsumption(response.data);
    } catch (error) {
      if (isStaleRefresh()) return rejectWithValue("");
      if (import.meta.env.DEV && !refresh && !getState().fuelUser.login && isFuelBackendUnavailable(error)) {
        return mockFeed(query);
      }
      if (statusIs(error, 404)) return null;
      return rejectWithValue(fuelRequestError(error, "Не удалось загрузить ленту."));
    }
  },
);

export const loadFuelConsumptionDraft = fuelThunk(
  "fuelConsumptions/loadDraft",
  async (_, { signal, rejectWithValue }) => {
    try {
      const { data } = await fuelConsumptionApi.getFuelConsumptionDraft({ signal });
      return readFuelConsumption(data);
    } catch (error) {
      if (statusIs(error, 404)) return null;
      return rejectWithValue(fuelRequestError(error, "Не удалось загрузить черновик."));
    }
  },
);

type FuelDraftFields = Parameters<typeof fuelConsumptionApi.createFuelConsumption>[0];

export const createFuelConsumptionDraft = fuelThunk(
  "fuelConsumptions/createDraft",
  async (fields: FuelDraftFields, { rejectWithValue }) => {
    try {
      const { data } = await fuelConsumptionApi.createFuelConsumption(fields);
      return readFuelConsumption(data);
    } catch (error) {
      return rejectWithValue(fuelRequestError(error, statusIs(error, 404)
        ? "Проверьте название, формат и размер файлов. Запрос должен быть меньше 32 МБ."
        : "Не удалось создать черновик автомобиля."));
    }
  },
);

export const publishFuelConsumption = fuelThunk(
  "fuelConsumptions/publish",
  async ({ id, ...fields }: Required<ApiPublicationRequest> & { id: number }, { rejectWithValue }) => {
    try {
      await fuelConsumptionApi.publishFuelConsumption(id, fields);
    } catch (error) {
      return rejectWithValue(fuelRequestError(error, "Не удалось опубликовать черновик автомобиля."));
    }
  },
);

export const deleteFuelConsumption = fuelThunk(
  "fuelConsumptions/delete",
  async (id: number, { rejectWithValue }) => {
    try {
      await fuelConsumptionApi.deleteFuelConsumption(id);
      return id;
    } catch (error) {
      return rejectWithValue(fuelRequestError(error, "Не удалось удалить автомобиль."));
    }
  },
);

export const setFuelConsumptionLike = fuelThunk(
  "fuelConsumptions/setLike",
  async ({ id, liked }: { id: number; liked: boolean }, { rejectWithValue }) => {
    if (mockOnly) {
      const car = FUEL_CONSUMPTIONS_MOCK.find((automobile) => automobile.id === id);
      return car ? savePwaLike(car, liked) : rejectWithValue("Автомобиль не найден.");
    }

    try {
      const { data } = await fuelConsumptionApi.setFuelConsumptionLike(id, { liked: liked ? 1 : 0 });
      return readFuelConsumption(data);
    } catch (error) {
      return rejectWithValue(fuelRequestError(error, "Не удалось изменить отметку «Нравится»."));
    }
  },
);
