import { useEffect, useState, type FormEvent } from "react";
import { Button, Form } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import { FUEL_TILES } from "../Routes";
import type { FuelConsumption } from "../modules/fuel_consumptions";
import { useFuelDispatch, useFuelSelector } from "../store";
import {
  createFuelConsumptionDraft,
  loadFuelConsumptionDraft,
  publishFuelConsumption,
} from "../store/fuelConsumptionThunks";
import { setFuelRequestError } from "../store/fuelInterfaceSlice";

export default function FuelDraftPage() {
  const dispatch = useFuelDispatch();
  const { draftAutomobile, draftLoaded } = useFuelSelector((state) => state.fuelConsumptions);

  useEffect(() => {
    const request = dispatch(loadFuelConsumptionDraft());
    return () => request.abort();
  }, [dispatch]);

  return (
    <main className="fuel-form-page">
      <h1>Добавление автомобиля</h1>
      {draftLoaded ? (
        <FuelAdditionForm draft={draftAutomobile} />
      ) : (
        <Button type="button" onClick={() => dispatch(loadFuelConsumptionDraft())}>
          Повторить загрузку
        </Button>
      )}
    </main>
  );
}

function useFilePreview() {
  const [file, setFile] = useState<File>();
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!file) {
      setUrl("");
      return;
    }

    const preview = URL.createObjectURL(file);
    setUrl(preview);
    return () => URL.revokeObjectURL(preview);
  }, [file]);

  return { url, setFile };
}

function FuelAdditionForm({ draft }: { draft: FuelConsumption | null }) {
  const dispatch = useFuelDispatch();
  const navigate = useNavigate();
  const image = useFilePreview();
  const video = useFilePreview();
  const photoSource = draft?.image_url || image.url;
  const videoSource = draft?.video_url || video.url;

  async function addAutomobile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const description = String(fields.get("description") ?? "").trim();
    if (!description) {
      dispatch(setFuelRequestError("Введите описание автомобиля."));
      return;
    }

    const details = {
      description,
      consumption_rate: Number(fields.get("consumption_rate")),
      fuel_tank_volume: Number(fields.get("fuel_tank_volume")),
    };
    let automobile = draft;
    if (!automobile) {
      const name = String(fields.get("name") ?? "").trim();
      const photoFile = fields.get("image");
      const videoFile = fields.get("video");
      if (!name || !(photoFile instanceof File) || !photoFile.size ||
        !(videoFile instanceof File) || !videoFile.size) {
        dispatch(setFuelRequestError("Укажите название и выберите фото и видео автомобиля."));
        return;
      }

      const result = await dispatch(createFuelConsumptionDraft({
        name, image: photoFile, video: videoFile, ...details,
      }));
      if (!createFuelConsumptionDraft.fulfilled.match(result)) return;
      automobile = result.payload;
    }

    const result = await dispatch(publishFuelConsumption({ id: automobile.id, ...details }));
    if (publishFuelConsumption.fulfilled.match(result)) navigate(FUEL_TILES);
  }

  return (
    <Form className="fuel-form" onSubmit={addAutomobile}>
      {draft && (
        <p className="mb-0">Файлы уже загружены. Заполните данные и добавьте автомобиль.</p>
      )}
      <Form.Group controlId="fuel-draft-name">
        <Form.Label>Название автомобиля</Form.Label>
        <Form.Control name="name" maxLength={120} defaultValue={draft?.name} readOnly={!!draft} required />
      </Form.Group>
      <Form.Group controlId="fuel-draft-image">
        <Form.Label>Фото (JPEG или PNG)</Form.Label>
        {!draft && <Form.Control name="image" type="file" accept=".jpg,.jpeg,.png" required
          onChange={(event) => image.setFile((event.target as HTMLInputElement).files?.[0])} />}
        {photoSource && <img className="fuel-form-preview" src={photoSource} alt="Фото автомобиля" />}
      </Form.Group>
      <Form.Group controlId="fuel-draft-video">
        <Form.Label>Видео (MP4)</Form.Label>
        {!draft && <Form.Control name="video" type="file" accept=".mp4" required
          onChange={(event) => video.setFile((event.target as HTMLInputElement).files?.[0])} />}
        {videoSource && <video className="fuel-form-preview" src={videoSource} controls
          playsInline preload="auto" aria-label="Видео автомобиля" />}
      </Form.Group>
      <Form.Group controlId="fuel-draft-description">
        <Form.Label>Описание</Form.Label>
        <Form.Control as="textarea" rows={3} name="description" maxLength={1000}
          defaultValue={draft?.description} required />
      </Form.Group>
      <Form.Group controlId="fuel-draft-consumption">
        <Form.Label>Расход, л/100 км</Form.Label>
        <Form.Control type="number" name="consumption_rate" min="0.01" max="99999" step="0.01"
          defaultValue={draft?.consumption_rate || ""} required />
      </Form.Group>
      <Form.Group controlId="fuel-draft-tank">
        <Form.Label>Объём бака, л</Form.Label>
        <Form.Control type="number" name="fuel_tank_volume" min="0.01" max="99999" step="0.01"
          defaultValue={draft?.fuel_tank_volume || ""} required />
      </Form.Group>
      <Button type="submit">Добавить автомобиль</Button>
    </Form>
  );
}
