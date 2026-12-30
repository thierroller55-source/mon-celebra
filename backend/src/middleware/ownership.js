import { Event } from '../models/Event.js';
import { Album } from '../models/Album.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Anti-IDOR : charge l'evenement cible et verifie qu'il appartient bien a
 * l'utilisateur authentifie avant toute lecture/modification sensible.
 * Le resultat est expose via req.event pour eviter une double requete.
 */
export const requireEventOwner = asyncHandler(async (req, res, next) => {
  const event = await Event.findById(req.params.id);

  if (!event || event.isDeleted) {
    throw ApiError.notFound('Evenement introuvable.');
  }

  if (String(event.ownerId) !== String(req.user.id)) {
    throw ApiError.forbidden("Vous n'avez pas acces a cet evenement.");
  }

  req.event = event;
  next();
});

/**
 * Anti-IDOR pour la corbeille : charge un evenement supprime (isDeleted) et
 * verifie qu'il appartient a l'utilisateur authentifie.
 */
export const requireTrashedEventOwner = asyncHandler(async (req, res, next) => {
  const event = await Event.findById(req.params.id);

  if (!event || !event.isDeleted) {
    throw ApiError.notFound('Evenement introuvable dans la corbeille.');
  }

  if (String(event.ownerId) !== String(req.user.id)) {
    throw ApiError.forbidden("Vous n'avez pas acces a cet evenement.");
  }

  req.event = event;
  next();
});

/** Anti-IDOR pour les albums : seul le proprietaire peut lire ou modifier. */
export const requireAlbumOwner = asyncHandler(async (req, res, next) => {
  const album = await Album.findById(req.params.id).select('+accessCodeHash');

  if (!album) {
    throw ApiError.notFound('Album introuvable.');
  }

  if (String(album.ownerId) !== String(req.user.id)) {
    throw ApiError.forbidden("Vous n'avez pas acces a cet album.");
  }

  req.album = album;
  next();
});
