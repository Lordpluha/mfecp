import { defineComponent, h, useId } from 'vue'

export const SERVER_HTML = '<button title="s1-0">a</button>'

export const Card = defineComponent({
  props: { text: { type: String, required: true } },
  emits: ['rate'],
  setup(props, { emit }) {
    const id = useId()
    const onClick = () => {
      if (props.text === 'bad click') throw new Error('bad click')
      emit('rate', 5)
    }
    return () => {
      if (props.text === 'bad render') throw new Error('bad render')
      return h('button', { title: id, onClick }, props.text)
    }
  },
})
