import { Card } from "react-bootstrap";
import { Link } from "react-router-dom";
import type { FuelConsumption } from "../modules/fuel_consumptions";
import { formatFuel } from "../modules/fuel_consumptions";
import { fuelFeedPath } from "../Routes";
import FuelImage from "./FuelImage";
import CarIcon from "./CarIcon";
import DeleteFuelConsumptionButton from "./DeleteFuelConsumptionButton";

interface Props {
  automobile: FuelConsumption;
  canDelete: boolean;
  onLike?: () => void;
}

export default function FuelConsumptionCard({ automobile, canDelete, onLike }: Props) {
  const likesClass = automobile.liked ? "likes is-liked" : "likes";
  const likes = <><CarIcon name="heart" />{automobile.likes_count}</>;

  return (
    <Card className="fuel-card">
      <Link to={fuelFeedPath(automobile.id)}>
        <div className="card-photo">
          <FuelImage key={automobile.image_url} source={automobile.image_url} name={automobile.name} />
          {!onLike && <span className={likesClass} aria-label={`${automobile.likes_count} отметок нравится`}>
            {likes}
          </span>}
        </div>
        <Card.Body>
          <Card.Title as="h2">{automobile.name}</Card.Title>
          <p className="consumption">
            <CarIcon name="fuel" />
            <strong>{formatFuel(automobile.consumption_rate)}</strong>
            <span>л/100 км</span>
          </p>
          <span className="fuel-card-details">Подробнее</span>
        </Card.Body>
      </Link>
      {onLike && (
        <button type="button" className={`${likesClass} fuel-tile-like`} onClick={onLike}
          aria-pressed={automobile.liked}
          aria-label={`Нравится: ${automobile.name}, ${automobile.likes_count}`}>
          {likes}
        </button>
      )}
      {canDelete && (
        <div className="fuel-card-actions"><DeleteFuelConsumptionButton automobile={automobile} /></div>
      )}
    </Card>
  );
}
