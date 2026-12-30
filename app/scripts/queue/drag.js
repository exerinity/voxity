let draggedElement = null;

function handleDragStart(e) {
    draggedElement = this;
    this.classList.add('dragging');
    if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', this.dataset.index);
    }
}

function handleDragOver(e) {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    if (!draggedElement || this === draggedElement) return;

    const list = elements.queueList;
    const sourceIndex = Number(draggedElement.dataset.index);
    const targetIndex = Number(this.dataset.index);
    if (!Number.isInteger(sourceIndex) || !Number.isInteger(targetIndex)) return;

    const rect = this.getBoundingClientRect();
    const insertAfter = e.clientY >= rect.top + rect.height / 2;
    if (insertAfter ? sourceIndex === targetIndex + 1 : sourceIndex === targetIndex - 1) return;

    const movedItem = queue[sourceIndex];
    const targetItem = queue[targetIndex];
    const currentItem = queue[currentIndex];
    if (!movedItem || !targetItem) return;

    queue.splice(sourceIndex, 1);
    const targetIndexAfterMove = queue.indexOf(targetItem);
    const insertIndex = targetIndexAfterMove + (insertAfter ? 1 : 0);
    queue.splice(insertIndex, 0, movedItem);

    if (insertAfter) {
        this.after(draggedElement);
    } else {
        this.before(draggedElement);
    }

    currentIndex = currentItem ? queue.indexOf(currentItem) : -1;
    Array.from(list.querySelectorAll('.queue-item')).forEach((item, index) => {
        item.dataset.index = index;
        const num = item.querySelector('.qi-num');
        if (num) num.textContent = String(index + 1);
    });
}

function handleDragEnd() {
    const items = elements.queueList.querySelectorAll('.queue-item');
    items.forEach((item) => {
        item.classList.remove('dragging');
    });
    draggedElement = null;
}

async function handleEntry(entry, options = {}) {
    if (!entry) return;
    const opts = options && typeof options === 'object' ? options : {};
    const { fromDirectory = false } = opts;

    if (entry.isFile) {
        await new Promise(resolve => {
            entry.file(file => {
                quf([file], { ignoreInvalid: fromDirectory });
                resolve();
            });
        });

    } else if (entry.isDirectory) {
        const reader = entry.createReader();

        async function readBatch() {
            return new Promise(resolve => {
                reader.readEntries(async entries => {
                    if (entries.length === 0) return resolve();

                    for (const e of entries) {
                        await handleEntry(e, { fromDirectory: true });
                    }

                    resolve(await readBatch());
                });
            });
        }

        await readBatch();
    }
}
