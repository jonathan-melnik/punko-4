import { CardId } from "../../../config/card-data.js";
import ArcherTower from "./archer/ArcherTower.js";

function create(scene, cardId) {
    if (cardId === CardId.Archer || cardId === CardId.ArcherEvo) {
        return new ArcherTower(scene, cardId);
    }
}

export default {
    create,
};
