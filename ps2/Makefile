EE_BIN = forgotten_path.elf
EE_OBJS = src/main.o src/gameplay.o
EE_LIBS = -lgskit -ldmakit -lpad -lm
EE_INCS += -I$(GSKIT)/ee/gs/include -I$(GSKIT)/ee/dma/include
EE_CFLAGS += -O2 -G0 -Wall -Wextra
EE_LDFLAGS += -L$(GSKIT)/lib

HOST_CC ?= cc

.PHONY: test-gameplay
test-gameplay:
	$(HOST_CC) -std=c99 -Wall -Wextra -Werror -pedantic -Isrc src/gameplay.c tests/gameplay_test.c -o /tmp/forgotten-realm-gameplay-test
	/tmp/forgotten-realm-gameplay-test
	rm -f /tmp/forgotten-realm-gameplay-test

ifeq ($(strip $(PS2SDK)),)
ifneq ($(MAKECMDGOALS),test-gameplay)
$(error PS2SDK is not set; source a PS2DEV environment before building the PS2 executable)
endif
else
include $(PS2SDK)/samples/Makefile.pref
include $(PS2SDK)/samples/Makefile.eeglobal
endif
