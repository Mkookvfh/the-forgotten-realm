#ifndef FORGOTTEN_REALM_GAMEPLAY_H
#define FORGOTTEN_REALM_GAMEPLAY_H

#define GAME_ENEMY_COUNT 5
#define GAME_WORLD_LENGTH 3600.0f

enum GameInput {
    GAME_INPUT_LEFT = 1u << 0,
    GAME_INPUT_RIGHT = 1u << 1,
    GAME_INPUT_ATTACK = 1u << 2,
    GAME_INPUT_DODGE = 1u << 3,
    GAME_INPUT_POTION = 1u << 4,
    GAME_INPUT_RESTART = 1u << 5
};

typedef struct {
    float x;
    int hp;
    int attack_cooldown;
    int active;
} GameEnemy;

typedef struct {
    float player_x;
    int facing;
    int hp;
    int max_hp;
    int potions;
    int gold;
    int xp;
    int level;
    int kills;
    int attack_cooldown;
    int attack_animation;
    int dodge_cooldown;
    int invulnerable;
    int game_over;
    unsigned int previous_input;
    GameEnemy enemies[GAME_ENEMY_COUNT];
} GameState;

void game_init(GameState *game);
void game_update(GameState *game, unsigned int input);

#endif
