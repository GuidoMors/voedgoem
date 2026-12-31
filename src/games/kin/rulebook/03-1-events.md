# Events

Events happen during the event phase. You trigger them by tapping event cards on the phase board.


These are the event phases available to all Kin, some might require a [[technology]].

| Event Card | Technology required |
|---|---|
| [[Seasons Change]] |   |
| [[Attrition]] |  |
| [[Lapsed Treaties]] |  |
| [[Archeology]] | [[Archeology Science]] |
| [[Council]] | [[Council Science]] |
| [[Tactician]] | [[Tactician Science]] OR [[Subterfuge Science]] |


## Seasons Change | event card
> This event is special in that it automatically activates at the start of the [[event phase]].
> When activated it [[untap]]s all other cards, and all buildings produce their resources.
> Id: seasons-change
> Behavior: seasons-change
// Untap all tapped cards, except the Seasons Change card itself. Every building produces its resource. This card taps.
// **Extra rules:** It automatically untaps at the start of the Event Phase. 


## Attrition | event card
> All [[army|armies]] on [[unbuilt]] [[snow]] lose 1 [[strength]].
> Id: attrition
> Behavior: attrition
> Parameters: strength-loss=1, terrain=snow, vault-extra-loss=1
// When activated, all armies on unbuilt snow tiles lose 1 strength. This card taps.
// Extra Rules: Armies with the core faction effect Arctic, either because they are Wanderers or hold their Faction Treaty, are unaffected.

## Lapsed Treaties | event card
> All [[Trade Treaty]] cards held by players who are no longer connected are dissolved. 
> Arbiters decide whether the promises on [[Promise Treaty]] cards were broken.
// When activated, remove all Trade Treaties from the Courts of players who are no longer connected. For each Promise Treaty with an arbiter, that arbiter submits whether they believe the treaty was broken last round. If an arbiter says yes, the giver of the treaty breaks it. This card taps.
// Extra Rules: This event is always on the phase board. It can only be activated when there is a Trade Treaty that lapses, or a Promise Treaty with an arbiter to judge.

## Archeology | event card
> A [[ruins]] is placed on a random tile.
> Id: archeology
> Behavior: archeology
// When activated, place a ruins block on a random unbuilt tile without an army on it that is not an ocean. This card taps.

## Council | event card
> A council is held between the players. 
> Each player has votes equal to their [[population]] to vote on [[law card]]s. 
> The law with the most votes is enacted for this round.
> Id: council
> Behavior: council
> Parameters: laws-drawn=3, grand-works-votes=3
// When activated, first discard laws enacted in previous rounds into the law deck discard pile. Then draw three random law cards from the law deck. In natural order, each player votes for one of the three laws. That law receives votes equal to the player's population. The law with the most votes is active for that round. In case of a tie, no law is enacted. Discard all laws that are not enacted into the law deck discard pile. This card taps.
// Extra Rules: If the [[Council Science]] is in a player's court, only that player may vote. If it is public, all players may vote.

## Tactician | event card
> An auction is held for a random [[tactics card]].
// When activated, draw a random card from the tactics deck. Players that know the Tactician Science technology bid gold in natural order, starting at 1 gold. The highest bidder claims the card. This card taps.
// Extra Rules: If a tactics card is drawn, only players who know the Tactician Science Technology may bid on it. If a secret tactics card is drawn, only players who know the Subterfuge Science Technology may bid on it. Players may only place bids higher than the current highest bid.

