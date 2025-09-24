import Home from './pages/Home.js'
import {Switch,Route,BrowserRouter} from 'react-router-dom'

const App = ()=>(
  <BrowserRouter>
    <Switch>
      <Route exact path="/" component = {Home}></Route>
    </Switch>
  </BrowserRouter>
)

export default App