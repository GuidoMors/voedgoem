# Empire | Chapter

Color: dark red

> Parameters: villages-per-player=1, emperor-villages=3, army-strength=4

## Rules:
The leader is the Emperor.
Place the neutral villages in natural order. No ordinary actions or passing are allowed until this placement is finished.

## Chapter components:
Authority: A resource. Each player starts with 0 [[authority]]. Authority cannot be bartered. A vassal's authority counts towards their Lord for victory conditions, just like all resources do. Its symbol is ✊.
The City States: A neutral player. They don't take turns and don't have a court. If any of their armies or buildings are attacked in a [[Battle]], they roll a strategic die for each strength in their [[strength pool]].
Neutral Villages: In natural order each player adds a neutral village to the world board. When it is the Emperor's turn, they put 3 neutral villages on the world board instead of 1. If no tile is available to place a neutral village, the Emperor chooses a village or city from another player to become a neutral village: any buildings inside it are removed, and the armies of that player on it are disbanded. If there is no such village or city either, no more neutral villages are placed. All these neutral villages are owned by the City States.
Neutral Armies: Put an army of 4 strength owned by the City States on each neutral village.
Neutral Cities: None are present at the start of this chapter. Every player can use the Neutral City blueprint during this chapter to [[Build]] a neutral city on a neutral village they own.

Cards (public): Unify, Suppress, Demagogue, Neutral City blueprint

## Neutral Village | building blueprint | ⬢ | 🏘
> Resource cost: cannot be built
> Build Power cost: cannot be built
> Garrison: 2
> Population: 1
> Army limit: 0
> Production: 1 authority
> Build conditions: On plains or snow, with at least a distance of 3 tiles from any tile building.
> Effects: Worth 1 [[population]]. Produces 1 [[authority]]. No buildings can be built inside of this tile building.

## Neutral City | building blueprint | ⬢ | 🏙
> Resource cost: 2 [[stone]], 2 [[gold]]
> Build Power cost: 4
> Garrison: 4
> Population: 2
> Army limit: 0
> Production: 2 authority
> Build conditions: Build on top of a [[neutral village]] you own and replace it.
> Effects: Worth 2 [[population]]. Produces 2 [[authority]]. No buildings can be built inside of this tile building.

## Unify | action card
> Id: unify
> Parameters: strength-factor=2
> Short description: If you own [[army|armies]] with more than double the [[strength]] adjacent to a [[neutral village]] or [[neutral city]] that you do not own, you may unify it: take ownership of the neutral village or city and the army standing on it.
> Phase: Control
> Condition: There is a neutral village or city that you do not own. The combined strength of your armies adjacent to it is more than double the strength of the army on it.
> On trigger: Select an untapped Control Character/Activation Card. Select a neutral village or city for which the condition is met.
> Payment: Tapping the selected character/activation card.
> Effect: Take ownership of the selected neutral village or city and the army standing on it.
> Extra rules: The garrison does not count. The neutral village or city can be owned by the City States or by another player. You may go over your army limit this way.

## Suppress | action card
> Id: surpress
> Parameters: authority-cost=1, strength-gain=1
> Short description: Spend 1 [[authority]] to increase the strength of an [[army]] on a [[Barracks]] or a building on which you can [[Recruit]].
> Phase: Control
> Condition: You have at least 1 authority. You have an army below maximum strength on a Barracks or a building on which you can Recruit.
> On trigger: Select an untapped Character/Activation Card (of any archetype). Select an army on a Barracks or a building on which you can Recruit.
> Payment: Tapping the selected character/activation card. Spend 1 authority.
> Effect: Increase the strength of the selected army by 1, up to the normal maximum strength.

## Demagogue | effect card
> Id: demagogue
> Parameters: authority-gain=3
> Short description: When you destroy a [[neutral village]] or [[neutral city]] through [[Battle]], gain 3 [[authority]].
> Condition: A neutral village or city is destroyed by you in this Battle, no matter who owns it.
> Trigger: Battle, when it has fully resolved
> Effect: Gain 3 authority.

## Victory Condition:
Check at the end of [[Control]], after the neutral villages are placed. The winner is declared when all villages and cities are under control of players: the City States own none.
The winner is the player with the most authority. If there is a tie in most authority, the winner is the Emperor (even if they don't have the most authority). If the Emperor is a vassal, their ultimate lord wins the tie instead. Vassals cannot win.

## Cleanup:
When this chapter ends, remove all chapter components: the cards, all authority, every neutral village and neutral city (without leaving ruins) and the armies of the City States. Players keep the armies they took over.
