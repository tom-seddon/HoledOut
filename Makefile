# Holed Out. Everything generated goes in $(BUILD).

PYTHON3?=python3
NODE?=node
CMAKE?=cmake
BUILD:=build

# Baron, the assembler: built from submodules/baron (pinned) into $(BUILD)/baron, unless BARON names another
BARON_BUILD:=$(BUILD)/baron
BARON?=$(BARON_BUILD)/src/baron
# Ninja if there is one, else CMake's default generator
CMAKE_GENERATOR:=$(if $(shell command -v ninja),-G Ninja,)

# zx02's own Makefile needs GNU make 3.82 or later; macOS's make is 3.81, so use MacPorts' (or Homebrew's) gmake there
ifeq ($(MAKE_VERSION),3.81)
RECENT_GNU_MAKE?=gmake
else
RECENT_GNU_MAKE?=$(MAKE)
endif

ORIG_HFE:=orig/hfe
# build/orig/NAME.ssd and build/orig/NAME/ (files + .inf) for each original disc
DISC_main:=Holed_Out_FSD0121_1
DISC_extra1:=Holed_Out_Extra_Courses_Vol_1_FSD0298_1
DISC_extra2:=Holed_Out_Extra_Courses_Vol_2_FSD0299_1
DISCS:=main extra1 extra2

# built by its own Makefile, its output (objects too) put in $(BUILD)/zx02, so the submodule stays clean
ZX02:=$(BUILD)/zx02/zx02

# what the game has in memory: C.CD (Model B) or C.CB (Master) at &1100, spt at &900, DRIVER at &426, which runs
# from &7C8, sets a BREAK handler at &7E0 and jumps to &1143
TRACE_ENTRIES:=--entry 7C8 --entry 7E0 --entry 1143
TRACE_FILES=--file $(BUILD)/orig/main/$(1)@1100 --file $(BUILD)/orig/main/spt@900 --file $(BUILD)/orig/main/DRIVER@426

.PHONY:all
all: orig dis check

##########################################################################

.PHONY:orig
orig: $(foreach D,$(DISCS),$(BUILD)/orig/$(D)/.stamp)

$(BUILD)/orig/%/.stamp: $(BUILD)/orig/%.ssd tools/dfsextract.py tools/dfscat.py
	rm -rf $(BUILD)/orig/$*
	$(PYTHON3) tools/dfsextract.py $< $(BUILD)/orig/$*
	touch $@

.PRECIOUS: $(BUILD)/orig/%.ssd
.SECONDEXPANSION:
$(BUILD)/orig/%.ssd: $(ORIG_HFE)/$$(DISC_$$*).hfe tools/hfe2ssd.py
	mkdir -p $(dir $@)
	$(PYTHON3) tools/hfe2ssd.py $< $@

##########################################################################

.PHONY:dis
dis: $(BUILD)/dis/cd.lst $(BUILD)/dis/cb.lst

$(BUILD)/dis/cd.lst: $(BUILD)/orig/main/.stamp tools/trace6502.py tools/dis6502.py
	mkdir -p $(dir $@)
	$(PYTHON3) tools/trace6502.py $@ $(call TRACE_FILES,C_CD) $(TRACE_ENTRIES)

$(BUILD)/dis/cb.lst: $(BUILD)/orig/main/.stamp tools/trace6502.py tools/dis6502.py
	mkdir -p $(dir $@)
	$(PYTHON3) tools/trace6502.py $@ $(call TRACE_FILES,C_CB) $(TRACE_ENTRIES)

##########################################################################

# The reassembled game: src/holedout.6502 is C.CD (Model B) and DRIVER with MASTER=0, C.CB (Master) with
# MASTER=1. `make check` assembles everything and compares it with the original files, byte for byte. Each build
# directory gets the files, their .inf, a listing (asm.lst) and Baron's symbol dump (symbols.json).

ASM_B:=$(BUILD)/asm/b
ASM_MASTER:=$(BUILD)/asm/master

.PHONY:asm
asm: baron
	mkdir -p $(ASM_B) $(ASM_MASTER)
	$(BARON) -D MASTER=0 -p $(ASM_B) --inf --symbols $(ASM_B)/symbols.json -v src/holedout.6502 src/driver2.6502 src/ffee.6502 > $(ASM_B)/asm.lst
	$(BARON) -D MASTER=1 -p $(ASM_MASTER) --inf --symbols $(ASM_MASTER)/symbols.json -v src/holedout.6502 > $(ASM_MASTER)/asm.lst

.PHONY:check
check: asm orig
	cmp $(ASM_B)/C.CD $(BUILD)/orig/main/C_CD
	cmp $(ASM_B)/DRIVER $(BUILD)/orig/main/DRIVER
	cmp $(ASM_B)/DRIVER2 $(BUILD)/orig/main/DRIVER2
	cmp $(ASM_B)/FFEE $(BUILD)/orig/main/FFEE
	cmp $(ASM_MASTER)/C.CB $(BUILD)/orig/main/C_CB
	@echo "C.CD, C.CB, DRIVER, DRIVER2 and FFEE are identical to the originals"

# the original main disc's files with the assembled ones in their place (submodules/beeb's ssd_create.py)
.PHONY:disc
disc: asm orig
	mkdir -p $(BUILD)/disc
	PYTHON3=$(PYTHON3) tools/mkdisc.sh $(BUILD)/disc/holedout.ssd $(BUILD)/orig/main $(ASM_B) $(ASM_MASTER)

# relocation test: the source assembled with SHIFT_PAD bytes inserted near the start, so nearly everything moves; hole 1
# played on a Model B and a Master must give the same view as the original disc's
SHIFT_PAD?=37
.PHONY:shift_test
shift_test: baron orig node_modules/.package-lock.json
	BARON=$(abspath $(BARON)) NODE=$(NODE) PYTHON3=$(PYTHON3) tools/shift_test.sh $(BUILD) $(BUILD)/orig/main $(ORIG_HFE)/$(DISC_main).hfe $(SHIFT_PAD)

##########################################################################

# Phony when it's ours: CMake decides whether anything needs rebuilding (configuring once)
.PHONY:baron
baron:
ifeq ($(BARON),$(BARON_BUILD)/src/baron)
	@test -f submodules/baron/extern/richc/CMakeLists.txt || (echo "submodules/baron is incomplete: git submodule update --init --recursive" && false)
	test -f $(BARON_BUILD)/CMakeCache.txt || $(CMAKE) -S submodules/baron -B $(BARON_BUILD) $(CMAKE_GENERATOR) -DCMAKE_BUILD_TYPE=Release
	$(CMAKE) --build $(BARON_BUILD)
endif

# phony: zx02's Makefile decides whether anything needs rebuilding
.PHONY:zx02
zx02:
	@test -f submodules/zx02/Makefile || (echo "submodules/zx02 is empty: git submodule update --init" && false)
	$(RECENT_GNU_MAKE) -C submodules/zx02 BUILD=$(abspath $(BUILD)/zx02) $(abspath $(ZX02))

.PHONY:compress_stats
compress_stats: zx02 orig
	$(PYTHON3) tools/compress_stats.py $(ZX02) $(BUILD)/orig

##########################################################################

# hole 1's drawing on a Model B, in jsbeeb: profile by routine, and counts

.PHONY:profile
profile: $(BUILD)/dis/cd.lst node_modules/.package-lock.json
	mkdir -p $(BUILD)/profile
	$(NODE) tools/hole_profile.mjs $(BUILD)/profile/hole1.json $(BUILD)/profile/hole1.png
	$(PYTHON3) tools/profsum.py $(BUILD)/profile/hole1.json $(BUILD)/dis/cd.lst 30

# negative control for the harness's BRK trap (tools/beeb.mjs): an error from BASIC must fail the run
.PHONY:brk_check
brk_check: node_modules/.package-lock.json
	$(NODE) tools/brk_check.mjs

.PHONY:draw_stats
draw_stats: node_modules/.package-lock.json
	$(NODE) tools/draw_stats.mjs

node_modules/.package-lock.json: package.json package-lock.json
	npm ci
	touch $@

##########################################################################

.PHONY:clean
clean:
	rm -rf $(BUILD)/orig $(BUILD)/dis $(BUILD)/asm $(BUILD)/disc $(BUILD)/shift $(BUILD)/zx02 $(BUILD)/baron $(BUILD)/profile
