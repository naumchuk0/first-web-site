$("#changeBackgroundSal").on('click', function() {
  $(".But").css({ "background": '#303030' });
  $("body").css({ "background": 'salmon' });
  $("#Str").css({ "background": '#303030' });
  $(this).addClass('hidden');
  $("#changeBackgroundBla").removeClass('hidden');
});

$("#changeBackgroundBla").on('click', function() {
  $(".But").css({ "background": 'salmon' });
  $("body").css({ "background": '#303030' });
  $("#Str").css({ "background": 'salmon' });
  $(this).addClass('hidden');
  $("#changeBackgroundSal").removeClass('hidden');
});

class Cellpie {
  constructor() {
    this.Jake = $("#ForDiv");
    this.Bob = $("#ForDiv2");
    this.lust_boy = 0;
    this.timeleft = 0;
    this.maxNumber = 0;
    this.playerId = localStorage.getItem('playerId') || crypto.randomUUID();
    localStorage.setItem('playerId', this.playerId);
    this.roomCode = null;
    this.poller = null;
    this.bindRoomControls();
  }

  bindRoomControls() {
    $("#createRoom").on('click', async () => {
      const mode = $("#Mode input[type='radio']:checked").val() || 'easy';
      const response = await fetch('/api/create-room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = await response.json();
      if (!response.ok) {
        this.setRoomStatus(data.error || 'Could not create room.');
        return;
      }
      await this.joinRoom(data.roomCode);
    });

    $("#joinRoom").on('click', async () => {
      const roomCode = String($("#roomCodeInput").val() || '').toUpperCase().trim();
      if (!roomCode) {
        this.setRoomStatus('Enter a room code to join.');
        return;
      }
      await this.joinRoom(roomCode);
    });
  }

  async joinRoom(roomCode) {
    const response = await fetch('/api/join-room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomCode, playerId: this.playerId }),
    });
    const data = await response.json();
    if (!response.ok) {
      this.setRoomStatus(data.error || 'Could not join room.');
      return;
    }

    this.roomCode = data.roomCode;
    $("#roomCodeInput").val(this.roomCode);
    this.setRoomStatus(`Room: ${this.roomCode}`);
    this.startPolling();
  }

  startPolling() {
    clearInterval(this.poller);
    this.fetchRoomState();
    this.poller = setInterval(() => this.fetchRoomState(), 1000);
  }

  async fetchRoomState() {
    if (!this.roomCode) return;
    const response = await fetch(`/api/room-state?roomCode=${this.roomCode}`);
    const data = await response.json();
    if (!response.ok) {
      this.setRoomStatus(data.error || 'Failed to load room.');
      return;
    }
    this.applyRoomState(data);
  }

  applyRoomState(state) {
    this.renderPlayers(state.players, state.maxNumber);

    if (this.maxNumber !== state.maxNumber || this.Jake.children('button').length === 0) {
      this.generateABOBUS(state.maxNumber, state.board);
    }

    const winner = state.players.find((p) => p.status === 'won');
    if (winner && winner.playerId !== this.playerId) {
      this.showPopup('Friend Won!');
      this.Jake.children('button').prop('disabled', true);
    }
  }

  renderPlayers(players, maxNumber) {
    const html = players
      .map((p) => {
        const isMe = p.playerId === this.playerId;
        const progress = `${p.progress}/${maxNumber}`;
        return `<p class="player-line ${isMe ? 'me' : ''}">${isMe ? 'You' : 'Friend'}: ${progress} (${p.status})</p>`;
      })
      .join('');
    $("#playersBoard").html(html || '<p>No players yet.</p>');
  }

  setRoomStatus(text) {
    $("#roomStatus").text(text);
  }

  async sendProgress(status = 'playing') {
    if (!this.roomCode) return;
    await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: this.roomCode,
        playerId: this.playerId,
        progress: this.lust_boy,
        status,
      }),
    });
  }

  showPopup(text) {
    this.Jake.addClass('blu');
    this.Jake.children("button").prop("disabled", true);
    if (this.Bob.children().length > 0) {
      this.Bob.children().remove();
    }
    const cssClass = text.includes('Won') ? 'Win' : 'Lose';
    this.Bob.append(`<button class="${cssClass}">${text}</button>`);
    this.Bob.removeClass('hidden');
    this.Bob.children().on("click", () => {
      this.Bob.children().remove();
      this.Bob.addClass('hidden');
      this.Jake.removeClass('blu');
      this.Jake.children().removeClass('gn');
      this.Jake.children("button").prop("disabled", false);
    });
  }

  s_b_e(qwe) {
    this.Jake.children("button").on("click", async (event) => {
      const target = $(event.currentTarget);
      const value = Number(target.val());

      if (value === 1 && this.lust_boy === 0) {
        this.timeleft = qwe * 2;
        clearInterval(this.timer);
        this.timer = setInterval(async () => {
          if (this.timeleft <= 0) {
            clearInterval(this.timer);
            this.showPopup('You Lose!');
            this.lust_boy = 0;
            await this.sendProgress('lost');
          }
          document.getElementById("timer").innerHTML = this.timeleft;
          this.timeleft -= 1;
        }, 1000);
      }

      if (value === this.lust_boy + 1) {
        target.addClass('gn');
        this.lust_boy += 1;
        await this.sendProgress('playing');

        if (value === qwe) {
          clearInterval(this.timer);
          this.showPopup('You Won!');
          this.lust_boy = 0;
          await this.sendProgress('won');
        }
      } else {
        clearInterval(this.timer);
        this.showPopup('You Lose!');
        this.lust_boy = 0;
        await this.sendProgress('lost');
      }
    });
  }

  generateABOBUS(qwerty, fixedBoard = null) {
    this.maxNumber = qwerty;
    this.Jake.children().remove();
    this.Jake.css("grid-template-rows", `repeat(${Math.sqrt(qwerty + 1)}, 1fr)`);
    this.Jake.css("grid-template-columns", `repeat(${Math.sqrt(qwerty + 1)}, 1fr)`);

    let board = fixedBoard;
    if (!board) {
      const arr = [];
      for (let i = 0; i < qwerty; i += 1) arr[i] = i + 1;
      board = arr.sort(() => 0.5 - Math.random());
    }

    for (let i = 0; i < qwerty; i += 1) {
      this.Jake.append(`<button class="But" value="${board[i]}">${board[i]}</button>`);
    }

    this.Jake.children().eq(qwerty / 2 - 1).after('<img src="visibility.png">');
    this.Jake.removeClass('hidden');
    this.s_b_e(qwerty);
  }

  loh() {
    this.lust_boy = 0;
    clearInterval(this.timer);
    let value = $("#Mode input[type='radio']:checked").val();
    if (!value) value = 'easy';

    if (value === 'easy') this.generateABOBUS(8);
    if (value === 'hard') this.generateABOBUS(24);
    if (value === 'very easy') this.generateABOBUS(48);

    this.roomCode = null;
    clearInterval(this.poller);
    this.setRoomStatus('Offline mode');
    $("#playersBoard").html('');
  }
}
