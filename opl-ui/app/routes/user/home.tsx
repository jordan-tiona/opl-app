import { PlayerHome, PlayerPage } from '~/components/profile'

export const HomePage: React.FC = () => (
    <PlayerPage>{(context) => <PlayerHome {...context} />}</PlayerPage>
)

export default HomePage
